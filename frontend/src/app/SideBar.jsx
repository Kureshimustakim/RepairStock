import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Keyboard, LogOut, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { useIsDesktop } from '@/shared/lib/useMedia';
import { GlobalSearch } from './GlobalSearch';
import { cn } from '@/shared/lib/utils';

/** Computer layout (lg and up): coffee-gradient side menu in groups. */
export function SideBar({ groups, isActive, pathname, shop, onLogout }) {
    const initials = (shop?.shop_name || 'RS').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    return (
        <aside className="side-gradient hidden lg:flex w-64 flex-shrink-0 flex-col text-[#EADDD3]">
            <Link to="/" replace className="flex items-center gap-3 px-5 h-20 flex-shrink-0">
                {shop?.logo
                    ? <img src={shop.logo} alt="" className="w-10 h-10 rounded-xl object-cover bg-white" />
                    : <span className="w-10 h-10 rounded-xl bg-[#EADDD3] text-[#2D1E17] flex items-center justify-center font-extrabold">{initials}</span>}
                <span className="min-w-0">
                    <span className="block font-extrabold tracking-tight text-[#F7F2EE] truncate">{shop?.shop_name || 'RepairStock'}</span>
                    <span className="block text-[11px] text-[#EADDD3]/60">RepairStock</span>
                </span>
            </Link>

            <nav aria-label="Main" className="flex-1 overflow-y-auto no-scrollbar px-3 pb-4 space-y-5">
                {groups.map(({ title, items }) => (
                    <div key={title}>
                        <p className="px-3 mb-1.5 text-[10px] font-bold tracking-[0.14em] text-[#EADDD3]/45">{title}</p>
                        <div className="space-y-0.5">
                            {items.map(({ name, href, Icon }) => {
                                const on = isActive(pathname, href);
                                return (
                                    <NavLink key={href} to={href} replace end={href === '/'}
                                        className={cn('pressable flex items-center gap-3 px-3 h-10 rounded-xl text-sm transition-colors',
                                            on ? 'bg-[#EADDD3] text-[#2D1E17] font-bold shadow-sm' : 'font-medium text-[#EADDD3]/80 hover:bg-white/10 hover:text-[#F7F2EE]')}>
                                        <Icon size={18} strokeWidth={on ? 2.4 : 2} /> {name}
                                    </NavLink>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            <button onClick={onLogout} className="m-3 mt-0 flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium text-[#EADDD3]/80 hover:bg-white/10 hover:text-[#F7F2EE]">
                <LogOut size={18} /> Logout
            </button>
        </aside>
    );
}

// Esc on an item beside its list goes back to the list
const LIST_OF = [[/^\/repairs\/(?!new$)[^/]+$/, '/repairs'], [/^\/retailers\/[^/]+$/, '/retailers'], [/^\/suppliers\/[^/]+$/, '/suppliers'],
    [/^\/sales\/(?!new$)[^/]+$/, '/bills'], [/^\/purchases\/(?!new$)[^/]+$/, '/bills?tab=purchases']];

const SHORTCUTS = [['/', 'Search everything'], ['N', 'Open the + New menu'], ['Esc', 'Close a menu, or go back to the list'], ['?', 'Show these shortcuts']];

const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
const popupOpen = () => !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');

/** Computer layout: bar above every page with search, the date and "+ New".
 * Keyboard: / search, N new, Esc back to the list, ? help. */
export function DesktopTopBar({ quickActions, onPick }) {
    const [open, setOpen] = useState(false);
    const [help, setHelp] = useState(false);
    const box = useRef(null);
    const search = useRef(null);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const desktop = useIsDesktop();

    useEffect(() => {
        if (!open) return undefined;
        const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    useEffect(() => {
        if (!desktop) return undefined;
        const onKey = (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
            if (e.key === 'Escape') {
                if (open) { setOpen(false); return; }
                if (typing(document.activeElement) || popupOpen()) return;
                const hit = LIST_OF.find(([re]) => re.test(pathname));
                if (hit) navigate(hit[1], { replace: true });
                return;
            }
            if (typing(e.target) || popupOpen()) return;
            if (e.key === '/') { e.preventDefault(); setOpen(false); search.current?.focus(); }
            else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); setOpen((v) => !v); }
            else if (e.key === '?') { e.preventDefault(); setHelp(true); }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [desktop, open, pathname, navigate]);

    return (
        <header className="hidden lg:flex items-center justify-between gap-4 h-16 px-8 border-b border-border bg-card/70 backdrop-blur-md flex-shrink-0 z-30">
            <GlobalSearch ref={search} />
            <div className="flex items-center gap-3">
                <p className="text-sm text-muted-foreground whitespace-nowrap">{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
                <button onClick={() => setHelp(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"
                    className="pressable w-9 h-9 flex items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"><Keyboard size={18} /></button>
                <div ref={box} className="relative">
                    <button onClick={() => setOpen((v) => !v)} aria-expanded={open} title="New (N)"
                        className="dock-fab pressable flex items-center gap-2 h-10 pl-3 pr-3.5 rounded-xl text-sm font-semibold text-[#F7F2EE]">
                        <Plus size={18} strokeWidth={2.5} /> New <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
                    </button>
                    {open && (
                        <div className="pop-in absolute right-0 top-full mt-2 w-56 bg-popover border border-border rounded-2xl shadow-premium-xl p-1.5 z-50">
                            {quickActions.map(({ name, href, Icon }) => (
                                <button key={href} onClick={() => { setOpen(false); onPick(href); }}
                                    className="w-full flex items-center gap-3 px-2.5 h-10 rounded-xl text-sm font-medium hover:bg-muted text-left">
                                    <span className="w-7 h-7 rounded-lg dock-gradient text-[#EADDD3] flex items-center justify-center"><Icon size={15} /></span>
                                    {name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <Dialog open={help} onOpenChange={setHelp}>
                <DialogContent className="sm:max-w-sm" aria-describedby={undefined}>
                    <DialogHeader><DialogTitle>Keyboard shortcuts</DialogTitle></DialogHeader>
                    <div className="divide-y divide-border">
                        {SHORTCUTS.map(([key, text]) => (
                            <div key={key} className="flex items-center justify-between py-2.5 text-sm">
                                <span>{text}</span>
                                <kbd className="font-sans min-w-8 text-center text-xs font-bold border border-border border-b-2 rounded-md px-2 py-1 bg-muted/50">{key}</kbd>
                            </div>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">In search: ↑ ↓ to move, Enter to open.</p>
                </DialogContent>
            </Dialog>
        </header>
    );
}
