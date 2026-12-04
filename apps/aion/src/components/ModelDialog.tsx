import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { models, ModelsOutputType } from '../local/client';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Checkbox } from '@project/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { errMsg } from '../lib/me';

export type M = ModelsOutputType['models'][0];
const PRESETS: Record<string, { url: string; model: string }> = {
  Ollama: { url: 'http://localhost:11434', model: 'qwen2.5:7b-instruct' },
  'LM Studio': { url: 'http://localhost:1234', model: '' },
  'OpenAI-compatible': { url: 'https://', model: '' },
};
const blank = (): Partial<M> => ({ name: '', provider: 'Ollama', baseUrl: '', model: 'qwen2.5:7b-instruct', secretName: '', location: 'Local', allowProjectData: true, paid: false, roles: ['Interview', 'Planning'], enabled: true, priority: 10 });

export default function ModelDialog({ open, initial, onClose, onSaved }: { open: boolean; initial: M | null; onClose: () => void; onSaved: (r: ModelsOutputType) => void }) {
  const [m, setM] = useState<Partial<M>>(blank());
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setM(initial ?? blank()); }, [open, initial]);
  const set = <K extends keyof M>(k: K, v: M[K]) => setM((p) => ({ ...p, [k]: v }));
  const toggleRole = (r: string) => set('roles', (m.roles ?? []).includes(r) ? (m.roles ?? []).filter((x) => x !== r) : [...(m.roles ?? []), r]);
  const save = async () => {
    setBusy(true);
    try { onSaved(await models({ action: 'save', model: m })); toast.success('Model saved'); onClose(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const cloud = m.location === 'Cloud';
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{initial ? 'Edit model' : 'Connect a model'}</DialogTitle></DialogHeader>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2"><Label>Name</Label><Input value={m.name} onChange={(e) => set('name', e.target.value)} placeholder="My Ollama (home PC)" /></div>
          <div className="space-y-1.5"><Label>Provider</Label>
            <Select value={m.provider} onValueChange={(v) => setM((p) => ({ ...p, provider: v, baseUrl: p.baseUrl || PRESETS[v].url, model: p.model || PRESETS[v].model }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.keys(PRESETS).map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select></div>
          <div className="space-y-1.5"><Label>Model</Label><Input dir="ltr" value={m.model} onChange={(e) => set('model', e.target.value)} placeholder="qwen2.5:7b-instruct" className="font-mono" /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Base URL</Label><Input dir="ltr" value={m.baseUrl} onChange={(e) => set('baseUrl', e.target.value)} placeholder="https://ollama.yourdomain.com" className="font-mono" />
            <p className="text-xs text-muted-foreground">Must be reachable from the AION server. For Ollama on your PC/VPS, use a private authenticated tunnel; mark it Local only when it runs on hardware you control.</p></div>
          <div className="space-y-1.5"><Label>Key secret (optional)</Label><Input dir="ltr" value={m.secretName} onChange={(e) => set('secretName', e.target.value.toUpperCase())} placeholder="AION_OLLAMA_KEY" className="font-mono" /></div>
          <div className="space-y-1.5"><Label>Priority (1 = first)</Label><Input type="number" min={1} value={m.priority} onChange={(e) => set('priority', Number(e.target.value) || 1)} /></div>
          <div className="space-y-1.5"><Label>Where it runs</Label>
            <Select value={m.location} onValueChange={(v) => setM((p) => ({ ...p, location: v, allowProjectData: v === 'Local' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="Local">Local — my PC / VPS</SelectItem><SelectItem value="Cloud">Cloud provider</SelectItem></SelectContent>
            </Select></div>
          <div className="space-y-2"><Label>Used for</Label>
            {['Interview', 'Planning', 'Execution'].map((r) => <label key={r} className="flex items-center gap-2 text-sm"><Checkbox checked={(m.roles ?? []).includes(r)} onCheckedChange={() => toggleRole(r)} />{r === 'Interview' ? 'Discovery interview' : r === 'Planning' ? 'Task planning' : 'Specialist manager execution'}</label>)}
          </div>
          {cloud && <div className="sm:col-span-2 rounded-xl border border-[hsl(var(--warning))]/40 bg-[hsl(var(--warning))]/10 p-3 space-y-2 text-sm">
            <label className="flex items-center justify-between gap-3">Allow project data to be sent to this provider<Switch checked={!!m.allowProjectData} onCheckedChange={(v) => set('allowProjectData', v)} /></label>
            <label className="flex items-center justify-between gap-3">This provider charges per use<Switch checked={!!m.paid} onCheckedChange={(v) => set('paid', v)} /></label>
            <p className="text-xs text-muted-foreground">Cloud models are never used until you allow project data. Paid models are used only while enabled.</p>
          </div>}
          <label className="flex items-center justify-between gap-3 text-sm sm:col-span-2">Enabled<Switch checked={!!m.enabled} onCheckedChange={(v) => set('enabled', v)} /></label>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 me-2 animate-spin" />}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
