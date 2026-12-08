/**
 * Mobile: top bar + floating bottom bar (Home, Stock, Retailers, Reports)
 * with the raised + button. Tablet/laptop (lg): side menu with the quick
 * actions on top and every screen below.
 */
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
    BarChart3, Boxes, FileText, Home, IndianRupee, LogOut, Menu, Plus, ReceiptIndianRupee, Settings, ShoppingCart,
    Store, Tags, Truck, Wallet, Wrench,
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/shared/ui/sheet';
import { cn } from '@/shared/lib/utils';
import { useShop } from '@/shared/api/queries';
import { saveBrand } from '@/shared/lib/brand';

// The + button order (client's order). Change the order here only.
export const QUICK_ACTIONS = [
    { name: 'New repair', href: '/repairs/new', Icon: Wrench },
    { name: 'New sale', href: '/sales/new', Icon: ShoppingCart },
    { name: 'New purchase', href: '/purchases/new', Icon: Truck },
    { name: 'Receive payment', href: '/payments/receive', Icon: IndianRupee },
    { name: 'Add expense', href: '/expenses/new', Icon: ReceiptIndianRupee },
];

const NAV = [
    { name: 'Home', href: '/', Icon: Home },
    { name: 'Repairs', href: '/repairs', Icon: Wrench },
    { name: 'Stock', href: '/stock', Icon: Boxes },
    { name: 'Retailers', href: '/retailers', Icon: Store },
    { name: 'Suppliers', href: '/suppliers', Icon: Truck },
    { name: 'Money', href: '/money', Icon: Wallet },
    { name: 'Bills', href: '/bills', Icon: FileText },
    { name: 'Prices', href: '/prices', Icon: Tags },
    { name: 'Reports', href: '/reports', Icon: BarChart3 },
    { name: 'Settings', href: '/settings', Icon: Settings },
];

const DOCK = [NAV[0], NAV[2], NAV[3], NAV[7]];

// Full-screen forms: no bottom bar, so the Save button can stay at the bottom.
const FORM_PAGES = ['/repairs/new', '/sales/new', '/purchases/new', '/payments/receive', '/payments/pay-supplier', '/expenses/new'];

function isActive(pathname, href) {
    return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppLayout({ children, onLogout }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { data: shop } = useShop();
    const [fabOpen, setFabOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    const isForm = FORM_PAGES.includes(location.pathname);

    useEffect(() => { setFabOpen(false); setMenuOpen(false); }, [location.pathname]);
    useEffect(() => { saveBrand(shop); }, [shop]); // shown on the login page

    const navList = (
        <nav className="space-y-0.5">
            {NAV.map(({ name, href, Icon }) => (
                <NavLink key={href} to={href} replace end={href === '/'}
                    className={cn('pressable flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium',
                        isActive(location.pathname, href) ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                    <Icon size={18} /> {name}
                </NavLink>
            ))}
            <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium text-destructive hover:bg-destructive/10">
                <LogOut size={18} /> Logout
            </button>
        </nav>
    );

    return (
        <div className="flex h-dvh bg-background overflow-hidden">
            {/* Side menu (tablet / laptop) */}
            <aside className="hidden lg:flex w-64 flex-col border-r border-border bg-card p-4 gap-4 overflow-y-auto">
                <Link to="/" replace className="px-2">
                    <span className="block text-xl font-extrabold tracking-tight">RepairStock</span>
                    <span className="block text-xs text-muted-foreground truncate">{shop?.shop_name}</span>
                </Link>
                <div className="grid gap-1.5">
                    {QUICK_ACTIONS.map(({ name, href, Icon }) => (
                        <button key={href} onClick={() => navigate(href)}
                            className="pressable flex items-center gap-2 px-3 h-9 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:opacity-90">
                            <Icon size={16} /> {name}
                        </button>
                    ))}
                </div>
                <div className="h-px bg-border" />
                {navList}
            </aside>

            <div className="flex-1 flex flex-col min-w-0">
                {/* Top bar (mobile) */}
                <header className="lg:hidden flex items-center justify-between h-14 px-4 bg-card border-b border-border flex-shrink-0 z-30">
                    <Link to="/" replace className="min-w-0">
                        <span className="text-lg font-extrabold tracking-tight">RepairStock</span>
                    </Link>
                    <div className="flex items-center gap-1">
                        <Link to="/repairs" replace aria-label="Repairs" className={cn('pressable w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted', isActive(location.pathname, '/repairs') ? 'text-primary' : 'text-muted-foreground')}>
                            <Wrench size={20} />
                        </Link>
                        <button aria-label="Menu" onClick={() => setMenuOpen(true)} className="pressable w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground">
                            <Menu size={22} />
                        </button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto">
                    <div className={cn('page-enter p-4 lg:p-8 lg:pb-8 max-w-6xl mx-auto', isForm ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]' : 'pb-[calc(7rem+env(safe-area-inset-bottom))]')}>{children}</div>
                </main>
            </div>

            {/* Menu sheet (mobile) */}
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetContent side="right" className="w-72">
                    <SheetHeader><SheetTitle>{shop?.shop_name || 'RepairStock'}</SheetTitle></SheetHeader>
                    <div className="mt-4">{navList}</div>
                </SheetContent>
            </Sheet>

            {/* Bottom bar + quick actions (mobile) */}
            {!isForm && fabOpen && <div className="fade-in lg:hidden fixed inset-0 z-40 bg-black/30" onClick={() => setFabOpen(false)} />}
            {!isForm && <div className="kb-hide lg:hidden fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-4 z-50 max-w-md mx-auto">
                {fabOpen && (
                    <div className="absolute left-1/2 bottom-full -translate-x-1/2 mb-10 flex flex-col items-center gap-2.5">
                        {QUICK_ACTIONS.map(({ name, href, Icon }, i) => (
                            <button key={href} onClick={() => navigate(href)}
                                style={{ animationDelay: `${(QUICK_ACTIONS.length - 1 - i) * 35}ms` }}
                                className="pop-in pressable flex items-center gap-2 pl-3 pr-4 py-2.5 rounded-full bg-card shadow-lg border border-border text-sm font-semibold whitespace-nowrap">
                                <Icon size={16} className="text-primary" /> {name}
                            </button>
                        ))}
                    </div>
                )}
                <div className="relative flex items-center justify-between h-16 px-6 rounded-full bg-card shadow-xl border border-border">
                    {DOCK.slice(0, 2).map(({ name, href, Icon }) => (
                        <Link key={href} to={href} replace className={cn('pressable flex flex-col items-center gap-0.5 px-1', isActive(location.pathname, href) ? 'text-primary' : 'text-muted-foreground')}>
                            <span className={cn('px-3 py-0.5 rounded-full transition-colors duration-200', isActive(location.pathname, href) && 'bg-primary/10')}><Icon size={20} /></span>
                            <span className={cn('text-[10px]', isActive(location.pathname, href) ? 'font-bold' : 'font-medium')}>{name}</span>
                        </Link>
                    ))}
                    <div className="w-14 flex-shrink-0" />
                    {DOCK.slice(2).map(({ name, href, Icon }) => (
                        <Link key={href} to={href} replace className={cn('pressable flex flex-col items-center gap-0.5 px-1', isActive(location.pathname, href) ? 'text-primary' : 'text-muted-foreground')}>
                            <span className={cn('px-3 py-0.5 rounded-full transition-colors duration-200', isActive(location.pathname, href) && 'bg-primary/10')}><Icon size={20} /></span>
                            <span className={cn('text-[10px]', isActive(location.pathname, href) ? 'font-bold' : 'font-medium')}>{name}</span>
                        </Link>
                    ))}
                    <button aria-label={fabOpen ? 'Close quick actions' : 'Quick actions'} onClick={() => setFabOpen((v) => !v)}
                        className="absolute left-1/2 -top-6 -translate-x-1/2 w-14 h-14 rounded-full bg-primary shadow-lg flex items-center justify-center text-primary-foreground transition-transform active:scale-95">
                        <Plus size={24} className={cn('transition-transform duration-200', fabOpen && 'rotate-45')} />
                    </button>
                </div>
            </div>}
        </div>
    );
}
