import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { plugins, PluginsOutputType } from '../local/client';
import { errMsg } from '../lib/me';

export type P = PluginsOutputType['plugins'][0];
export const CAPS = ['coding', 'code-review', 'knowledge-graph', 'browser', 'research', 'planning', 'verification', 'documents'];
export const blankPlugin: P = { id: '', name: '', kind: 'HTTP Service', baseUrl: '', description: '', capabilities: [], allowsSensitiveData: false, enabled: true, priority: 10, secretName: '', timeoutSeconds: 60, health: 'Unknown', lastChecked: '', manifest: '', instructions: '', sourceUrl: '' };

export function CapPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [custom, setCustom] = useState('');
  const all = [...new Set([...CAPS, ...value])];
  const toggle = (c: string) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">{all.map((c) => (
        <button key={c} type="button" onClick={() => toggle(c)} className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${value.includes(c) ? 'bg-primary text-primary-foreground border-primary' : 'text-muted-foreground hover:bg-secondary'}`}>{c}</button>
      ))}</div>
      <div className="flex gap-2"><Input placeholder="Add custom capability, e.g. video-edit" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <Button type="button" variant="outline" onClick={() => { const c = custom.trim().toLowerCase().replace(/\s+/g, '-'); if (c && !value.includes(c)) onChange([...value, c]); setCustom(''); }}>Add</Button></div>
    </div>
  );
}

export default function PluginDialog({ open, initial, onClose, onSaved }: { open: boolean; initial: P | null; onClose: () => void; onSaved: (list: P[]) => void }) {
  const [v, setV] = useState<P>(blankPlugin);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setV(initial ?? blankPlugin); setErr({}); } }, [open, initial]);
  const set = <K extends keyof P>(k: K, val: P[K]) => setV((p) => ({ ...p, [k]: val }));
  const http = v.kind === 'HTTP Service';
  const save = async () => {
    const e: Record<string, string> = {};
    if (!v.name.trim()) e.name = 'Name is required.';
    if (http && !/^https?:\/\/.+/.test(v.baseUrl)) e.baseUrl = 'Enter the https:// address of your server or tunnel.';
    if (v.secretName && !/^AION_[A-Z0-9_]+$/.test(v.secretName)) e.secretName = 'Use the form AION_MY_TOOL_KEY.';
    if (v.capabilities.length === 0) e.caps = 'Pick at least one capability.';
    setErr(e); if (Object.keys(e).length) return;
    setBusy(true);
    try { const r = await plugins({ action: 'save', plugin: { ...v, id: v.id || undefined } }); onSaved(r.plugins); onClose(); toast.success('Plugin saved'); }
    catch (x) { toast.error(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{v.id ? 'Edit plugin' : 'Connect a plugin'}</DialogTitle><DialogDescription>Any tool that speaks the AION plugin protocol (GET /health, GET /manifest, POST /run), or a skill of written instructions.</DialogDescription></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Name</Label><Input value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="OpenHands worker" />{err.name && <p className="text-xs text-destructive">{err.name}</p>}</div>
            <div className="space-y-1"><Label>Type</Label><Select value={v.kind} onValueChange={(k) => set('kind', k)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="HTTP Service">HTTP Service</SelectItem><SelectItem value="Skill">Skill (instructions)</SelectItem></SelectContent></Select></div>
          </div>
          {http && <>
            <div className="space-y-1"><Label>Base URL</Label><Input value={v.baseUrl} onChange={(e) => set('baseUrl', e.target.value)} placeholder="https://tools.yourdomain.com/openhands" />{err.baseUrl && <p className="text-xs text-destructive">{err.baseUrl}</p>}</div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1 col-span-2"><Label>Secret name (optional)</Label><Input value={v.secretName} onChange={(e) => set('secretName', e.target.value.toUpperCase())} placeholder="AION_OPENHANDS_KEY" className="font-mono" />{err.secretName && <p className="text-xs text-destructive">{err.secretName}</p>}</div>
              <div className="space-y-1"><Label>Timeout (s)</Label><Input type="number" value={v.timeoutSeconds} onChange={(e) => set('timeoutSeconds', Number(e.target.value) || 60)} /></div>
            </div>
          </>}
          <div className="space-y-1"><Label>Capabilities</Label><CapPicker value={v.capabilities} onChange={(c) => set('capabilities', c)} />{err.caps && <p className="text-xs text-destructive">{err.caps}</p>}</div>
          <div className="space-y-1"><Label>Description</Label><Textarea rows={2} value={v.description} onChange={(e) => set('description', e.target.value)} /></div>
          {!http && <div className="space-y-1"><Label>Instructions</Label><Textarea rows={6} className="font-mono text-xs" value={v.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder="Steps the agent must follow for this capability…" /></div>}
          <div className="grid grid-cols-3 gap-3 items-end">
            <div className="space-y-1"><Label>Priority (1 = first)</Label><Input type="number" value={v.priority} onChange={(e) => set('priority', Number(e.target.value) || 10)} /></div>
            <label className="flex items-center gap-2 text-sm"><Switch checked={v.allowsSensitiveData} onCheckedChange={(c) => set('allowsSensitiveData', c)} />Sensitive data OK</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={v.enabled} onCheckedChange={(c) => set('enabled', c)} />Enabled</label>
          </div>
        </div>
        <DialogFooter><Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
