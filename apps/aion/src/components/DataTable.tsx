import { ReactNode, useMemo, useState } from 'react';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { ArrowUpDown, Search } from 'lucide-react';

export type Col<R> = { key: string; label: string; render: (r: R) => ReactNode; sortValue?: (r: R) => string | number };

type Props<R> = { rows: R[]; cols: Col<R>[]; search: (r: R) => string; toolbar?: ReactNode; onRow?: (r: R) => void; actions?: (r: R) => ReactNode; empty?: string; pageSize?: number };

export default function DataTable<R extends { id: string }>({ rows, cols, search, toolbar, onRow, actions, empty = 'Nothing here yet.', pageSize = 15 }: Props<R>) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    let r = rows.filter((x) => !q || search(x).toLowerCase().includes(q.toLowerCase()));
    const c = sort && cols.find((c) => c.key === sort.key);
    if (sort && c?.sortValue) { const v = c.sortValue; r = [...r].sort((a, b) => (v(a) > v(b) ? 1 : v(a) < v(b) ? -1 : 0) * sort.dir); }
    return r;
  }, [rows, q, sort, cols, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const view = filtered.slice(page * pageSize, page * pageSize + pageSize);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="ps-9" placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        </div>
        {toolbar}
      </div>
      <div className="rounded-xl border bg-card/60 overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            {cols.map((c) => (
              <TableHead key={c.key} className="text-start">
                {c.sortValue ? <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((s) => ({ key: c.key, dir: s?.key === c.key && s.dir === 1 ? -1 : 1 }))}>{c.label}<ArrowUpDown className="h-3 w-3 opacity-50" /></button> : c.label}
              </TableHead>
            ))}
            {actions && <TableHead className="w-24" />}
          </TableRow></TableHeader>
          <TableBody>
            {view.length === 0 && <TableRow><TableCell colSpan={cols.length + 1} className="text-center text-muted-foreground py-10">{empty}</TableCell></TableRow>}
            {view.map((r) => (
              <TableRow key={r.id} className={onRow ? 'cursor-pointer' : ''} onClick={() => onRow?.(r)}>
                {cols.map((c) => <TableCell key={c.key}>{c.render(r)}</TableCell>)}
                {actions && <TableCell onClick={(e) => e.stopPropagation()}><div className="flex gap-1 justify-end">{actions(r)}</div></TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex justify-center gap-2 items-center text-sm">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</Button>
          <span className="text-muted-foreground">{page + 1} / {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>›</Button>
        </div>
      )}
    </div>
  );
}
