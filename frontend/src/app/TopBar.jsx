/** Computer layout (lg and up): one bar at the top with the pages as pills,
 * search, "+ New" and the shop menu. No side menu.
 * Keyboard: / or Ctrl+K search, N new, Esc back to the list, ? help. */
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Keyboard, LogOut, Plus, Settings } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { BrandMark, IconCircle, Menu, Tray } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { GlobalSearch } from './GlobalSearch';

// The six pages used every day; the rest (Suppliers, Prices, Reports) are under "More".
// Settings is in the shop menu on the right.
const ALWAYS = ['Home', 'Repairs', 'Sales', 'Retailers', 'Stock', 'Money'];

// Esc on an item beside its list goes back to the list
const LIST_OF = [[/^\/repairs\/(?!new$)[^/]+$/, '/repairs'], [/^\/retailers\/[^/]+$/, '/retailers'], [/^\/suppliers\/[^/]+$/, '/suppliers'],
    [/^\/sales\/(?!new$)[^/]+$/, '/bills'], [/^\/purchases\/(?!new$)[^/]+$/, '/bills?tab=purchases']];

const SHORTCUTS = [['/', 'Search everything (also Ctrl K)'], ['N', 'Open the + New menu'], ['Esc', 'Close a menu, or go back to the list'], ['?', 'Show these shortcuts']];

const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
const popupOpen = () => !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');

function initialsOf(name) {
    return (name || 'RS').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

const PILL = 'flex items-center justify-center gap-1 h-9 px-3.5 rounded-full text-sm font-medium whitespace-nowrap';
const PAGE = cn(PILL, 'transition-colors text-ink-2 hover:text-foreground active:text-foreground');
const ROW = 'w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium text-left transition-colors';

export function DesktopTopBar({ nav, isActive, shop, quickActions, onPick, onLogout }) {
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const desktop = useIsDesktop();
    // Which menu is open: false, true (clicked) or 'key' (opened from the keyboard)
    const [newOpen, setNewOpen] = useState(false);
    const [moreOpen, setMoreOpen] = useState(false);
    const [shopOpen, setShopOpen] = useState(false);
    const [help, setHelp] = useState(false);
    const searchBox = useRef(null);

    const pages = nav.filter((x) => ALWAYS.includes(x.name));
    const extra = nav.filter((x) => !ALWAYS.includes(x.name));
    const extraOn = extra.find((x) => isActive(pathname, x.href));
    const at = extraOn ? pages.length : pages.findIndex((x) => isActive(pathname, x.href));

    useEffect(() => { setMoreOpen(false); setShopOpen(false); setNewOpen(false); }, [pathname]); // close menus on a new page

    useEffect(() => {
        if (!desktop) return undefined;
        const onKey = (e) => {
            if (e.defaultPrevented) return;
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k' && !popupOpen()) {
                e.preventDefault();
                searchBox.current?.focus();
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key === 'Escape') {
                if (newOpen) { setNewOpen(false); return; }
                if (typing(document.activeElement) || popupOpen()) return;
                const hit = LIST_OF.find(([re]) => re.test(pathname));
                // The list keeps its filter
                if (hit) navigate(hit[1].includes('?') ? hit[1] : hit[1] + search, { replace: true });
                return;
            }
            if (typing(e.target) || popupOpen()) return;
            if (e.key === '/') { e.preventDefault(); setNewOpen(false); searchBox.current?.focus(); }
            else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); setNewOpen((v) => (v ? false : 'key')); }
            else if (e.key === '?') { e.preventDefault(); setHelp(true); }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [desktop, newOpen, pathname, search, navigate]);

    const moreLabel = <>{extraOn ? extraOn.name : 'More'} <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform duration-200', moreOpen && 'rotate-180')} /></>;

    return (
        // White bar with a thin line; the inside lines up with the page content
        <header className="hidden lg:block flex-shrink-0 relative z-30 bg-card border-b border-border">
            <div className="flex items-center gap-4 h-[68px] px-8 max-w-[1400px] mx-auto">
            <Link to="/" replace aria-label="RepairStock home" title="RepairStock" className="flex-shrink-0 flex items-center gap-2.5">
                <BrandMark className="w-10 h-10" />
                <span className="text-lg font-bold tracking-tight hidden min-[1360px]:inline">RepairStock</span>
            </Link>

            {/* The pages, as pills in one tray */}
            <Tray role="navigation" aria-label="Main" at={at} itemClass={PILL} items={[
                ...pages.map(({ name, href }) => ({
                    key: href, lit: name,
                    el: <Link to={href} replace aria-current={isActive(pathname, href) ? 'page' : undefined} className={PAGE}>{name}</Link>,
                })),
                {
                    key: 'more', lit: moreLabel,
                    el: (
                        <Menu open={moreOpen} setOpen={setMoreOpen} align="left" className="w-48"
                            button={<button type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={!!moreOpen} className={cn(PAGE, 'w-full')}>{moreLabel}</button>}>
                            {extra.map(({ name, href, Icon }) => (
                                <Link key={href} to={href} replace className={cn(ROW, isActive(pathname, href) ? 'bg-brand-soft' : 'hover:bg-muted')}>
                                    <Icon size={16} aria-hidden="true" /> {name}
                                </Link>
                            ))}
                        </Menu>
                    ),
                },
            ]} />

            <div className="ml-auto flex items-center gap-2.5 flex-shrink-0">
                <GlobalSearch ref={searchBox} />

                <Menu open={newOpen} setOpen={setNewOpen} className="w-56"
                    button={(
                        <button type="button" onClick={() => setNewOpen((v) => !v)} aria-expanded={!!newOpen} title="New (N)"
                            className="pressable flex items-center gap-1.5 h-10 pl-3 pr-3.5 rounded-full bg-brand text-brand-foreground text-sm font-semibold hover:bg-brand/85 active:bg-brand/85">
                            <Plus size={18} strokeWidth={2.5} aria-hidden="true" className={cn('transition-transform duration-200', newOpen && 'rotate-45')} /> New
                        </button>
                    )}>
                    {quickActions.map(({ name, href, Icon }) => (
                        <button key={href} type="button" onClick={() => { setNewOpen(false); onPick(href); }} className={cn(ROW, 'px-2.5 hover:bg-muted')}>
                            <IconCircle icon={Icon} size={15} className="w-7 h-7" />
                            {name}
                        </button>
                    ))}
                </Menu>

                <Menu open={shopOpen} setOpen={setShopOpen} className="w-60"
                    button={(
                        <button type="button" onClick={() => setShopOpen((v) => !v)} aria-expanded={!!shopOpen} aria-label="Shop menu"
                            className="pressable flex items-center gap-1 h-10 pl-1 pr-2 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground hover:border-input">
                            {shop?.logo
                                ? <img src={shop.logo} alt="" className="w-8 h-8 rounded-full object-cover bg-white ring-1 ring-border" />
                                : <span className="w-8 h-8 rounded-full bg-hero text-brand flex items-center justify-center text-xs font-semibold">{initialsOf(shop?.owner_name || shop?.shop_name)}</span>}
                            <ChevronDown size={15} aria-hidden="true" className={cn('transition-transform duration-200', shopOpen && 'rotate-180')} />
                        </button>
                    )}>
                    <div className="px-3 py-2.5 border-b border-border mb-1">
                        <p className="font-semibold text-sm truncate">{shop?.shop_name || 'RepairStock'}</p>
                        <p className="text-xs text-muted-foreground truncate">{shop?.owner_name || 'Owner'}</p>
                    </div>
                    <Link to="/settings" replace className={cn(ROW, 'hover:bg-muted')}><Settings size={16} aria-hidden="true" /> Settings</Link>
                    <button type="button" onClick={() => { setShopOpen(false); setHelp(true); }} className={cn(ROW, 'hover:bg-muted')}>
                        <Keyboard size={16} aria-hidden="true" /> Keyboard shortcuts <kbd className="ml-auto font-sans text-[11px] font-medium border border-border rounded-md px-1.5 bg-muted">?</kbd>
                    </button>
                    <button type="button" onClick={onLogout} className={cn(ROW, 'text-destructive hover:bg-destructive-soft')}><LogOut size={16} aria-hidden="true" /> Logout</button>
                </Menu>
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
                    <p className="text-xs text-muted-foreground">In a menu and in search: ↑ ↓ to move, Enter to open.</p>
                </DialogContent>
            </Dialog>
        </div>
        </header>
    );
}
