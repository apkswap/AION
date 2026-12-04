import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createProject } from '../local/client';
import { errMsg, useMe } from '../lib/me';

export default function NewProjectButton() {
  const me = useMe();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (me.role !== 'CEO') return null;
  const submit = async () => {
    if (!name.trim()) return setErr('Give the project a name.');
    setBusy(true);
    try { const r = await createProject({ name: name.trim() }); setOpen(false); setName(''); nav(`/projects/${r.id}`); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <Button onClick={() => { setOpen(true); setErr(''); }} className="gap-2"><Plus className="h-4 w-4" />New objective</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New objective</DialogTitle><DialogDescription>MASTER AI will open a discovery interview for it.</DialogDescription></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="pn">Project name</Label>
            <Input id="pn" value={name} autoFocus placeholder="e.g. AION Phase 01" onChange={(e) => { setName(e.target.value); setErr(''); }} onKeyDown={(e) => e.key === 'Enter' && submit()} />
            {err && <p className="text-xs text-destructive">{err}</p>}
          </div>
          <DialogFooter><Button onClick={submit} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Start discovery</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
