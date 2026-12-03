import { memo, useMemo } from 'react';
import { ReactFlow, Background, Controls, MiniMap, Handle, Position, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CheckCircle2, CircleSlash, Cpu, Flag, Route, ShieldCheck, User, XCircle } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import type { GEdge, GNode, NodeState } from '../lib/execGraph';

export const stateStyle: Record<NodeState, { ring: string; text: string; icon: typeof CheckCircle2 }> = {
  Completed: { ring: 'border-[hsl(var(--success))]/50', text: 'text-[hsl(var(--success))]', icon: CheckCircle2 },
  Failed: { ring: 'border-destructive/60', text: 'text-destructive', icon: XCircle },
  Skipped: { ring: 'border-border', text: 'text-muted-foreground', icon: CircleSlash },
  Idle: { ring: 'border-border', text: 'text-muted-foreground', icon: CircleSlash },
};
const kindIcon = { request: User, router: Route, tool: Cpu, check: ShieldCheck, result: Flag };

type Data = { n: GNode; selected: boolean; dim: boolean };

const ExecNode = memo(({ data }: NodeProps<Node<Data>>) => {
  const { n, selected, dim } = data;
  const S = stateStyle[n.state];
  const K = kindIcon[n.kind];
  return (
    <div className={cn('w-[220px] rounded-lg border bg-card px-3 py-2.5 transition-opacity', S.ring, selected && 'ring-2 ring-primary', dim && 'opacity-30')}>
      <Handle type="target" position={Position.Left} className="!bg-muted-foreground !w-1.5 !h-1.5 !border-0" />
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 rounded bg-secondary grid place-items-center shrink-0"><K className="h-3.5 w-3.5 text-muted-foreground" /></div>
        <div className="min-w-0 flex-1"><div className="text-xs font-semibold truncate">{n.title}</div><div className="text-[10px] text-muted-foreground truncate font-mono">{n.subtitle}</div></div>
        <S.icon className={cn('h-3.5 w-3.5 shrink-0', S.text)} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <span className={S.text}>{n.state}</span>{n.durationMs != null && <span className="font-mono tabular-nums">{n.durationMs} ms</span>}
      </div>
      {n.error && <div className="mt-1 text-[10px] text-destructive line-clamp-2">{n.error}</div>}
      <Handle type="source" position={Position.Right} className="!bg-muted-foreground !w-1.5 !h-1.5 !border-0" />
    </div>
  );
});

const nodeTypes = { exec: ExecNode };

export default function GatewayGraph({ nodes, edges, selected, onSelect, query }: { nodes: GNode[]; edges: GEdge[]; selected: string; onSelect: (id: string) => void; query: string }) {
  const q = query.trim().toLowerCase();
  const rf = useMemo(() => {
    const tools = nodes.filter((n) => n.kind === 'tool');
    const col: Record<GNode['kind'], number> = { request: 0, router: 1, tool: 2, check: 3, result: 4 };
    const fn: Node<Data>[] = nodes.map((n) => {
      const ti = tools.indexOf(n);
      const y = n.kind === 'tool' ? (ti - (tools.length - 1) / 2) * 120 : 0;
      const dim = !!q && !`${n.title} ${n.subtitle} ${n.state}`.toLowerCase().includes(q);
      return { id: n.id, type: 'exec', position: { x: col[n.kind] * 280, y }, data: { n, selected: n.id === selected, dim } };
    });
    const fe: Edge[] = edges.map((e) => ({
      id: e.id, source: e.source, target: e.target, label: e.label, animated: false,
      style: { stroke: e.state === 'Failed' ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground) / 0.6)', strokeWidth: 1.5, strokeDasharray: e.label === 'fallback' ? '5 4' : undefined },
      labelStyle: { fill: 'hsl(var(--muted-foreground))', fontSize: 10 }, labelBgStyle: { fill: 'hsl(var(--card))' },
    }));
    return { fn, fe };
  }, [nodes, edges, selected, q]);

  return (
    <ReactFlow nodes={rf.fn} edges={rf.fe} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.2 }} minZoom={0.3} maxZoom={2}
      nodesDraggable={false} nodesConnectable={false} onNodeClick={(_, n) => onSelect(n.id)} onPaneClick={() => onSelect('')} proOptions={{ hideAttribution: true }}>
      <Background gap={20} size={1} color="hsl(var(--border))" />
      <Controls showInteractive={false} className="!shadow-none [&>button]:!bg-card [&>button]:!border-border [&>button]:!fill-foreground" />
      <MiniMap pannable zoomable className="!bg-card !border" maskColor="hsl(var(--background) / 0.7)" nodeColor={() => 'hsl(var(--muted-foreground))'} />
    </ReactFlow>
  );
}
