import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { toast } from 'sonner';
import { runTask } from '../local/client';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { errMsg } from '../lib/me';

export default function DispatchDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [task, setTask] = useState('');
  const [sensitive, setSensitive] = useState(true);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r = await runTask({ task: task.trim(), sensitive });
      (r.status === 'Success' ? toast.success : toast.error)(`${r.status} · ${r.capability}${r.plugin ? ` · ${r.plugin}` : ''}`);
      setTask(''); onClose(); onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Dispatch a task</DialogTitle>
          <DialogDescription>The gateway picks a tool by capability, falls back in priority order, and records every attempt as evidence.</DialogDescription></DialogHeader>
        <Textarea rows={4} value={task} onChange={(e) => setTask(e.target.value)} placeholder="e.g. Build a knowledge graph of the repository docs" />
        <label className="flex items-center justify-between text-sm">Sensitive — send only to tools approved for sensitive data<Switch checked={sensitive} onCheckedChange={setSensitive} /></label>
        <DialogFooter><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={go} disabled={busy || !task.trim()} className="gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}Dispatch</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
