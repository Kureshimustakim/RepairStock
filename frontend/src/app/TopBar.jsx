/** Computer layout (lg and up): one bar at the top with the pages as pills,
 * search, "+ New" and the shop menu. No side menu.
 * Keyboard: / search, N new, Esc back to the list, ? help. */
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Keyboard, LogOut, Plus, Settings, Store } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import { GlobalSearch } from './GlobalSearch';

// Pages always shown on a small laptop; the rest go under "More" below 1280px.
const ALWAYS = ['Home', 'Repairs', 'Bills', 'Retailers', 'Stock', 'Money'];

// Esc on an item beside its list goes back to the list
const LIST_OF = [[/^\/repairs\/(?!new$)[^/]+$/, '/repairs'], [/^\/retailers\/[^/]+$/, '/retailers'], [/^\/suppliers\/[^/]+$/, '/suppliers'],
    [/^\/sales\/(?!new$)[^/]+$/, '/bills'], [/^\/purchases\/(?!new$)[^/]+$/, '/bills?tab=purchases']];

const SHORTCUTS = [['/', 'Search everything'], ['N', 'Open the + New menu'], ['Esc', 'Close a menu, or go back to the list'], ['?', 'Show these shortcuts']];

const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
const popupOpen = () => !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');

/** A small dropdown that closes on an outside click. */
function useDropdown() {
    const [open, setOpen] = useState(false);
    const box = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);
    return { open, setOpen, box };
}

function initialsOf(name) {
    return (name || 'RS').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

const pill = (on) => cn('pressable flex items-center gap-1 h-9 px-3.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors',
    on ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-secondary');

export function DesktopTopBar({ nav, isActive, shop, quickActions, onPick, onLogout }) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const desktop = useIsDesktop();
    const newMenu = useDropdown();
    const more = useDropdown();
    const shopMenu = useDropdown();
    const [help, setHelp] = useState(false);
    const search = useRef(null);

    const extra = nav.filter((x) => !ALWAYS.includes(x.name));
    const extraOn = extra.find((x) => isActive(pathname, x.href));

    const { setOpen: setMore } = more;
    const { setOpen: setShopMenu } = shopMenu;
    const { open: newOpen, setOpen: setNewOpen } = newMenu;
    useEffect(() => { setMore(false); setShopMenu(false); }, [pathname, setMore, setShopMenu]); // close menus on a new page

    useEffect(() => {
        if (!desktop) return undefined;
        const onKey = (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
            if (e.key === 'Escape') {
                if (newOpen) { setNewOpen(false); return; }
                if (typing(document.activeElement) || popupOpen()) return;
                const hit = LIST_OF.find(([re]) => re.test(pathname));
                if (hit) navigate(hit[1], { replace: true });
                return;
            }
            if (typing(e.target) || popupOpen()) return;
            if (e.key === '/') { e.preventDefault(); setNewOpen(false); search.current?.focus(); }
            else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); setNewOpen((v) => !v); }
            else if (e.key === '?') { e.preventDefault(); setHelp(true); }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [desktop, newOpen, setNewOpen, pathname, navigate]);

    return (
        // Soft white-to-page gradient with a thin line; the inside lines up with the page content
        <header className="hidden lg:block flex-shrink-0 z-30 bg-gradient-to-b from-white to-background border-b border-border/70">
            <div className="flex items-center gap-4 h-[68px] px-8 max-w-[1400px] mx-auto">
            <Link to="/" replace aria-label="RepairStock home" title="RepairStock" className="flex-shrink-0 flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-full bg-foreground flex items-center justify-center shadow-sm">
                    <svg width="46%" height="46%" viewBox="0 0 32 32" aria-hidden="true">
                        <polygon points="16,4 28,27 4,27" fill="#fff" />
                    </svg>
                </span>
                <span className="text-lg font-bold tracking-tight hidden min-[1360px]:inline">RepairStock</span>
            </Link>

            {/* The pages, as pills in one white capsule */}
            <nav aria-label="Main" className="flex items-center gap-0.5 p-1 rounded-full bg-card shadow-sm min-w-0">
                {nav.map(({ name, href }) => (
                    <Link key={href} to={href} replace aria-current={isActive(pathname, href) ? 'page' : undefined}
                        className={cn(pill(isActive(pathname, href)), !ALWAYS.includes(name) && 'hidden xl:flex')}>
                        {name}
                    </Link>
                ))}
                <div ref={more.box} className="relative xl:hidden">
                    <button onClick={() => more.setOpen((v) => !v)} aria-expanded={more.open} className={pill(!!extraOn)}>
                        {extraOn ? extraOn.name : 'More'} <ChevronDown size={15} className={cn('transition-transform', more.open && 'rotate-180')} />
                    </button>
                    {more.open && (
                        <div className="pop-in absolute left-0 top-full mt-2 w-48 bg-popover rounded-2xl shadow-premium-xl p-1.5 z-50">
                            {extra.map(({ name, href, Icon }) => (
                                <Link key={href} to={href} replace
                                    className={cn('flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium', isActive(pathname, href) ? 'bg-secondary font-medium' : 'hover:bg-muted')}>
                                    <Icon size={16} /> {name}
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </nav>

            <div className="ml-auto flex items-center gap-2.5 flex-shrink-0">
                <GlobalSearch ref={search} />

                <div ref={newMenu.box} className="relative">
                    <button onClick={() => newMenu.setOpen((v) => !v)} aria-expanded={newMenu.open} title="New (N)"
                        className="pressable flex items-center gap-1.5 h-10 pl-3 pr-3.5 rounded-full bg-secondary text-foreground text-sm font-semibold hover:bg-[#DCDDE2]">
                        <Plus size={18} strokeWidth={2.5} /> New
                    </button>
                    {newMenu.open && (
                        <div className="pop-in absolute right-0 top-full mt-2 w-56 bg-popover rounded-2xl shadow-premium-xl p-1.5 z-50">
                            {quickActions.map(({ name, href, Icon }) => (
                                <button key={href} onClick={() => { newMenu.setOpen(false); onPick(href); }}
                                    className="w-full flex items-center gap-3 px-2.5 h-10 rounded-xl text-sm font-medium hover:bg-muted text-left">
                                    <span className="w-7 h-7 rounded-full bg-foreground text-white flex items-center justify-center"><Icon size={14} /></span>
                                    {name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div ref={shopMenu.box} className="relative">
                    <button onClick={() => shopMenu.setOpen((v) => !v)} aria-expanded={shopMenu.open} aria-label="Shop menu"
                        className="pressable flex items-center gap-1 h-10 pl-1 pr-2 rounded-full bg-card shadow-sm text-muted-foreground hover:text-foreground">
                        {shop?.logo
                            ? <img src={shop.logo} alt="" className="w-8 h-8 rounded-full object-cover bg-white" />
                            : <span className="w-8 h-8 rounded-full bg-secondary text-foreground flex items-center justify-center text-xs font-semibold">{initialsOf(shop?.owner_name || shop?.shop_name)}</span>}
                        <ChevronDown size={15} />
                    </button>
                    {shopMenu.open && (
                        <div className="pop-in absolute right-0 top-full mt-2 w-60 bg-popover rounded-2xl shadow-premium-xl p-1.5 z-50">
                            <div className="px-3 py-2.5 border-b border-border mb-1">
                                <p className="font-semibold text-sm truncate">{shop?.shop_name || 'RepairStock'}</p>
                                <p className="text-xs text-muted-foreground truncate">{shop?.owner_name || 'Owner'}</p>
                            </div>
                            <Link to="/shop" replace className="flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium hover:bg-muted"><Store size={16} /> Shop details</Link>
                            <Link to="/settings" replace className="flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium hover:bg-muted"><Settings size={16} /> Settings</Link>
                            <button onClick={() => { shopMenu.setOpen(false); setHelp(true); }} className="w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium hover:bg-muted text-left">
                                <Keyboard size={16} /> Keyboard shortcuts <kbd className="ml-auto font-sans text-[11px] font-medium border border-border rounded-md px-1.5 bg-muted">?</kbd>
                            </button>
                            <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium text-destructive hover:bg-destructive-soft text-left"><LogOut size={16} /> Logout</button>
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
                                <kbd className="font-sans min-w-8 text-center text-xs font-semibold border border-border border-b-2 rounded-md px-2 py-1 bg-muted/50">{key}</kbd>
                            </div>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">In search: ↑ ↓ to move, Enter to open.</p>
                </DialogContent>
            </Dialog>
        </div>
        </header>
    );
}
