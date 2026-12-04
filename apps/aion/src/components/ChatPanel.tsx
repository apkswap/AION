import { useEffect, useRef, useState } from 'react';
import { Send, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Markdown } from '@project/components/markdown';
import { cn } from '@project/components/lib/utils';
import { sendAnswer, GetProjectOutputType } from '../local/client';
import { errMsg } from '../lib/me';

type Msg = GetProjectOutputType['messages'][0];

export default function ChatPanel({ projectId, messages, canSend, onChange }: { projectId: string; messages: Msg[]; canSend: boolean; onChange: () => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, pending]);
  const send = async () => {
    const t = text.trim();
    if (!t || pending) return;
    setPending(t); setText('');
    try { await sendAnswer({ projectId, content: t }); await onChange(); }
    catch (e) { toast.error(errMsg(e)); setText(t); } finally { setPending(null); }
  };
  return (
    <div className="card-3d rounded-2xl flex flex-col h-[60vh] min-h-[420px]">
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((m) => <Bubble key={m.id} role={m.role} content={m.content} />)}
        {pending && <Bubble role="CEO" content={pending} />}
        {pending && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />MASTER AI is recording your answer…</div>}
        <div ref={end} />
      </div>
      {canSend ? (
        <div className="border-t p-3 flex gap-2 items-end">
          <Textarea rows={2} value={text} placeholder='Answer, add a note, or type "skip"' className="resize-none" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <Button size="icon" onClick={send} disabled={!text.trim() || !!pending}><Send className="h-4 w-4" /></Button>
        </div>
      ) : <div className="border-t p-3 text-xs text-muted-foreground text-center">Only the CEO answers MASTER AI. You can comment on documents.</div>}
    </div>
  );
}

function Bubble({ role, content }: { role: string; content: string }) {
  const ai = role === 'MASTER AI';
  return (
    <div className={cn('flex gap-3', !ai && 'flex-row-reverse')}>
      {ai && <div className="h-8 w-8 shrink-0 rounded-xl bg-primary/15 border border-primary/30 grid place-items-center text-primary"><Sparkles className="h-4 w-4" /></div>}
      <div className={cn('rounded-2xl px-4 py-2.5 text-sm max-w-[80%]', ai ? 'bg-secondary' : 'bg-primary text-primary-foreground')}>
        {ai ? <Markdown className="prose-sm">{content}</Markdown> : <p className="whitespace-pre-wrap">{content}</p>}
      </div>
    </div>
  );
}
