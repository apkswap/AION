import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { importSkill } from '../local/client';
import { CapPicker } from './PluginDialog';
import { errMsg } from '../lib/me';

export default function ImportSkillDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [caps, setCaps] = useState<string[]>(['planning']);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!/^https:\/\/.+/.test(url)) return setErr('Paste a https:// link to one file, e.g. a SKILL.md on GitHub.');
    if (!caps.length) return setErr('Pick at least one capability.');
    setBusy(true);
    try { const r = await importSkill({ url: url.trim(), name: name || undefined, capabilities: caps }); toast.success(`Imported ${r.name}`); setUrl(''); setName(''); onDone(); onClose(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Import a skill from GitHub</DialogTitle><DialogDescription>Use a raw GitHub SKILL.md URL. Imported instructions are untrusted: the skill starts disabled and cannot receive sensitive data until you review and explicitly enable it.</DialogDescription></DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1"><Label>File URL</Label><Input value={url} onChange={(e) => { setUrl(e.target.value); setErr(''); }} placeholder="https://github.com/…/SKILL.md" /></div>
          <div className="space-y-1"><Label>Name (optional)</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Read from the file if left empty" /></div>
          <div className="space-y-1"><Label>Use it for</Label><CapPicker value={caps} onChange={setCaps} /></div>
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
        <DialogFooter><Button onClick={go} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Import</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
