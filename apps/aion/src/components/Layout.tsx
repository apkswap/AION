import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, FileText, ShieldCheck, Users, Plug, History, Cpu, Network,
  PanelLeftClose, PanelLeftOpen, Search, Moon, Sun, LogOut, type LucideIcon,
} from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { Button } from '@project/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@project/components/ui/tooltip';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@project/components/ui/command';
import { useMe } from '../lib/me';
import { useAuth } from '../local/auth';
import { useTheme } from '../lib/status';
import StatusBar from './StatusBar';

type Item = { to: string; label: string; icon: LucideIcon };
export const NAV: { group: string; items: Item[] }[] = [
  { group: 'Operate', items: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/gateway', label: 'Execution Gateway', icon: Network },
    { to: '/projects', label: 'Tasks & Projects', icon: FolderKanban },
    { to: '/approvals', label: 'Approvals', icon: ShieldCheck },
  ] },
  { group: 'Knowledge', items: [
    { to: '/documents', label: 'Documents', icon: FileText },
    { to: '/runs', label: 'Run History', icon: History },
  ] },
  { group: 'Configure', items: [
    { to: '/models', label: 'Models & Providers', icon: Cpu },
    { to: '/plugins', label: 'Tools & Plugins', icon: Plug },
    { to: '/team', label: 'Team & Access', icon: Users },
  ] },
];

export default function Layout() {
  const me = useMe();
  const { logout } = useAuth();
  const nav = useNavigate();
  const [dark, setDark] = useTheme();
  const [compact, setCompact] = useState(() => localStorage.getItem('aion-compact') === '1');
  const [search, setSearch] = useState(false);
  useEffect(() => { localStorage.setItem('aion-compact', compact ? '1' : '0'); }, [compact]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((v) => !v); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const link = ({ isActive }: { isActive: boolean }) =>
    cn('flex items-center gap-3 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap h-9',
      compact ? 'justify-center w-9 mx-auto' : 'px-2.5',
      isActive ? 'bg-sidebar-accent text-foreground shadow-[inset_2px_0_0_hsl(var(--primary))]' : 'text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent/60');

  return (
    <TooltipProvider delayDuration={200}>
      <div className="h-screen flex overflow-hidden">
        <aside className={cn('hidden md:flex flex-col border-e border-sidebar-border bg-sidebar transition-[width] duration-200 shrink-0', compact ? 'w-[60px]' : 'w-60')}>
          <div className={cn('h-14 flex items-center gap-2.5 border-b border-sidebar-border shrink-0', compact ? 'justify-center' : 'px-4')}>
            <div className="h-7 w-7 rounded-md bg-primary/15 border border-primary/30 grid place-items-center text-primary font-bold text-sm">A</div>
            {!compact && <div><div className="font-semibold text-sm tracking-tight leading-none">AION</div><div className="text-[10px] text-muted-foreground mt-0.5">Orchestration Network</div></div>}
          </div>
          <nav className="flex-1 overflow-y-auto py-3 space-y-4">
            {NAV.map((g) => (
              <div key={g.group} className={compact ? '' : 'px-2'}>
                {!compact && <div className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">{g.group}</div>}
                <div className="space-y-0.5">
                  {g.items.map((n) => compact ? (
                    <Tooltip key={n.to}><TooltipTrigger asChild><NavLink to={n.to} end={n.to === '/'} className={link}><n.icon className="h-4 w-4" /></NavLink></TooltipTrigger><TooltipContent side="right">{n.label}</TooltipContent></Tooltip>
                  ) : (
                    <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}><n.icon className="h-4 w-4 shrink-0" />{n.label}</NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <button onClick={() => setCompact((v) => !v)} className={cn('h-11 border-t border-sidebar-border flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground', compact ? 'justify-center' : 'px-4')}>
            {compact ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" />Collapse</>}
          </button>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b flex items-center gap-3 px-4 shrink-0 glass">
            <div className="md:hidden h-7 w-7 rounded-md bg-primary/15 grid place-items-center text-primary font-bold text-sm">A</div>
            <button onClick={() => setSearch(true)} className="flex items-center gap-2 h-8 px-3 rounded-md border bg-background/50 text-xs text-muted-foreground w-full max-w-xs hover:border-primary/40">
              <Search className="h-3.5 w-3.5" />Jump to…<kbd className="ms-auto font-mono text-[10px] border rounded px-1">Ctrl K</kbd>
            </button>
            <StatusBar />
            <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => void logout()} aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
            <div className="hidden sm:flex items-center gap-2 ps-3 border-s shrink-0">
              <div className="h-7 w-7 rounded-full bg-secondary grid place-items-center text-xs font-semibold uppercase">{me.email[0]}</div>
              <div className="leading-tight"><div className="text-xs font-medium max-w-[140px] truncate">{me.email}</div><div className="text-[10px] text-primary font-semibold">{me.role}</div></div>
            </div>
          </header>
          <nav className="md:hidden flex gap-1 overflow-x-auto border-b px-2 py-1.5">
            {NAV.flatMap((g) => g.items).map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cn('px-2.5 h-8 rounded-md text-xs flex items-center gap-1.5 whitespace-nowrap', isActive ? 'bg-secondary text-foreground' : 'text-muted-foreground')}><n.icon className="h-3.5 w-3.5" />{n.label}</NavLink>)}
          </nav>
          <main className="flex-1 overflow-y-auto"><div className="p-4 md:p-6 max-w-[1500px] mx-auto"><Outlet /></div></main>
        </div>

        <CommandDialog open={search} onOpenChange={setSearch}>
          <CommandInput placeholder="Search screens…" />
          <CommandList>
            <CommandEmpty>No match.</CommandEmpty>
            {NAV.map((g) => (
              <CommandGroup key={g.group} heading={g.group}>
                {g.items.map((n) => <CommandItem key={n.to} onSelect={() => { nav(n.to); setSearch(false); }}><n.icon className="h-4 w-4 me-2" />{n.label}</CommandItem>)}
              </CommandGroup>
            ))}
          </CommandList>
        </CommandDialog>
      </div>
    </TooltipProvider>
  );
}
