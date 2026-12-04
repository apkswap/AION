import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { getContext } from '../local/client';
import { Panel } from './ui-bits';

export default function ContextPanel({ projectId }: { projectId: string }) {
  const [json, setJson] = useState<string | null>(null);
  useEffect(() => { getContext({ projectId }).then((r) => setJson(r.json)).catch(() => setJson('{}')); }, [projectId]);
  return (
    <Panel title="Project memory sent to plugins" action={json && <Button size="sm" variant="ghost" className="gap-1" onClick={() => { navigator.clipboard.writeText(json); toast.success('Copied'); }}><Copy className="h-4 w-4" />Copy</Button>}>
      <p className="text-sm text-muted-foreground mb-3">Every run carries this packet — objective, decisions, task plan and latest HANDOFF — so a tool or a resumed session continues from exactly where the project stands.</p>
      {json == null ? <Skeleton className="h-64" /> : <pre className="rounded-lg bg-secondary p-3 text-xs font-mono whitespace-pre-wrap max-h-[60vh] overflow-auto">{json}</pre>}
    </Panel>
  );
}
