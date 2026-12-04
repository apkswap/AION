import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Download, Loader2, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Markdown } from '@project/components/markdown';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { addComment, documentAction, getDocument, GetDocumentOutputType } from '../local/client';
import { cn } from '@project/components/lib/utils';
import { PageHeader, Panel, StatusPill } from '../components/ui-bits';
import { errMsg, fmtDate, useMe } from '../lib/me';

export default function DocumentView() {
  const { id = '' } = useParams();
  const me = useMe();
  const nav = useNavigate();
  const [data, setData] = useState<GetDocumentOutputType | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [decide, setDecide] = useState<'approve' | 'reject' | null>(null);
  const [note, setNote] = useState('');
  const [noteErr, setNoteErr] = useState('');
  const load = useCallback(() => getDocument({ id }).then(setData).catch((e) => toast.error(errMsg(e))), [id]);
  useEffect(() => { setData(null); load(); }, [load]);
  if (!data) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-[60vh] rounded-2xl" /></div>;
  const d = data.document;
  const isCeo = me.role === 'CEO';
  const act = async (action: 'submit' | 'approve' | 'reject', n?: string) => {
    if (action === 'reject' && !n?.trim()) return setNoteErr('Explain what needs to change.');
    setBusy(true);
    try { await documentAction({ id, action, note: n }); toast.success(action === 'submit' ? 'Submitted for review' : action === 'approve' ? 'Approved' : 'Rejected'); setDecide(null); setNote(''); await load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const post = async () => {
    if (!comment.trim()) return;
    setBusy(true);
    try { await addComment({ documentId: id, body: comment }); setComment(''); await load(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([d.content], { type: 'text/markdown' }));
    a.download = `${d.kind === 'HANDOFF.md' ? 'HANDOFF' : d.kind.replace(/\s/g, '-')}-v${d.version}.md`;
    a.click();
  };
  return (
    <div className="space-y-5">
      <Link to={d.projectId ? `/projects/${d.projectId}` : '/documents'} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{d.projectName || 'Documents'}</Link>
      <PageHeader title={d.title} subtitle={`${d.kind} · created ${fmtDate(d.createdAt)}`} action={
        <div className="flex flex-wrap gap-2 items-center">
          <StatusPill status={d.status} />
          <Button variant="outline" size="sm" className="gap-1" onClick={download}><Download className="h-4 w-4" />Download</Button>
          {isCeo && d.status === 'Draft' && <Button size="sm" variant="outline" disabled={busy} onClick={() => act('submit')}>Submit for review</Button>}
          {isCeo && (d.status === 'Draft' || d.status === 'In Review') && <>
            <Button size="sm" variant="outline" className="gap-1 text-destructive" onClick={() => { setNoteErr(''); setDecide('reject'); }}><X className="h-4 w-4" />Reject</Button>
            <Button size="sm" className="gap-1" onClick={() => setDecide('approve')}><Check className="h-4 w-4" />Approve v{d.version}</Button>
          </>}
        </div>} />
      {d.decidedAt && <div className={cn('rounded-xl border p-3 text-sm', d.status === 'Approved' ? 'border-[hsl(var(--success)/0.4)]' : 'border-destructive/40')}>
        <b>{d.status}</b> by {d.decidedBy || 'CEO'} on {fmtDate(d.decidedAt)}{d.decisionNote && <> — {d.decisionNote}</>}
      </div>}
      <div className="grid lg:grid-cols-3 gap-4">
        <Panel className="lg:col-span-2"><Markdown className="prose prose-sm max-w-none">{d.content}</Markdown></Panel>
        <div className="space-y-4">
          <Panel title="Versions">
            <ul className="space-y-1">{data.versions.map((v) => (
              <li key={v.id}><button onClick={() => nav(`/documents/${v.id}`)} className={cn('w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm', v.id === d.id ? 'bg-primary/15 text-primary font-semibold' : 'hover:bg-secondary')}>v{v.version}<StatusPill status={v.status} /></button></li>
            ))}</ul>
          </Panel>
          <Panel title={`Comments (${data.comments.length})`}>
            <div className="space-y-3 mb-3">
              {data.comments.map((c) => <div key={c.id} className="text-sm"><div className="text-xs text-muted-foreground">{c.author} · {fmtDate(c.createdAt)}</div><p className="whitespace-pre-wrap">{c.body}</p></div>)}
              {data.comments.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
            </div>
            <div className="flex gap-2 items-end"><Textarea rows={2} value={comment} placeholder="Add a review comment" onChange={(e) => setComment(e.target.value)} /><Button size="icon" disabled={busy || !comment.trim()} onClick={post}><Send className="h-4 w-4" /></Button></div>
          </Panel>
        </div>
      </div>
      <Dialog open={!!decide} onOpenChange={(o) => !o && setDecide(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{decide === 'approve' ? `Approve ${d.title}?` : `Reject ${d.title}?`}</DialogTitle>
            <DialogDescription>{decide === 'approve' ? 'Your approval binds to this exact version. Any later version needs a new approval.' : 'MASTER AI will need a new version that addresses your note.'}</DialogDescription></DialogHeader>
          <Textarea rows={3} placeholder={decide === 'approve' ? 'Optional note' : 'What needs to change? (required)'} value={note} onChange={(e) => { setNote(e.target.value); setNoteErr(''); }} />
          {noteErr && <p className="text-xs text-destructive">{noteErr}</p>}
          <DialogFooter><Button variant={decide === 'reject' ? 'destructive' : 'default'} disabled={busy} onClick={() => decide && act(decide, note)}>{busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />}{decide === 'approve' ? 'Approve' : 'Reject'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
