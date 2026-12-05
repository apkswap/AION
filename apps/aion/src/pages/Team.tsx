import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { members, MembersOutputType } from '../local/client';
import { PageHeader, Panel, StatusPill } from '../components/ui-bits';
import Confirm from '../components/Confirm';
import { errMsg, useMe } from '../lib/me';

type M = MembersOutputType['members'][0];

export default function Team() {
  const me = useMe();
  const [list, setList] = useState<M[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'CEO' | 'Reviewer'>('Reviewer');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<M | null>(null);
  useEffect(() => { members({ action: 'list' }).then((r) => setList(r.members)).catch((e) => toast.error(errMsg(e))); }, []);
  const run = async (p: Parameters<typeof members>[0]) => { setBusy(true); try { setList((await members(p)).members); return true; } catch (e) { toast.error(errMsg(e)); return false; } finally { setBusy(false); } };
  const add = async () => {
    if (!z.string().email().safeParse(email.trim()).success) return setErr('Enter a valid email.');
    if (await run({ action: 'save', email, role })) { setEmail(''); toast.success('Member added'); }
  };
  const isCeo = me.role === 'CEO';
  return (
    <div className="space-y-6">
      <PageHeader title="Team" subtitle="Only the CEO approves. Reviewers can read and comment." />
      {isCeo && (
        <Panel title="Add member">
          <div className="flex flex-wrap gap-2 items-start">
            <div className="flex-1 min-w-[220px]"><Input placeholder="name@company.com" value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} />{err && <p className="text-xs text-destructive mt-1">{err}</p>}</div>
            <Select value={role} onValueChange={(v) => setRole(v as 'CEO' | 'Reviewer')}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Reviewer">Reviewer</SelectItem><SelectItem value="CEO">CEO</SelectItem></SelectContent></Select>
            <Button onClick={add} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Add</Button>
          </div>
          <p className="text-xs text-muted-foreground mt-3">People also need access to this app from the workspace's Users page.</p>
        </Panel>
      )}
      <Panel title="Members">
        {!list ? <Skeleton className="h-24" /> : (
          <ul className="divide-y">
            {list.map((m) => (
              <li key={m.id} className="py-3 flex items-center gap-3">
                <span className="flex-1 truncate text-sm">{m.email}</span><StatusPill status={m.role} />
                {isCeo && m.email !== me.email && <Button size="icon" variant="ghost" onClick={() => setDel(m)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Remove member?" description={`${del?.email} will lose their AION role.`} onConfirm={() => { if (del) run({ action: 'delete', id: del.id }); setDel(null); }} />
    </div>
  );
}
