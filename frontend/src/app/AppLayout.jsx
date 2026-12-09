/**
 * Mobile: top bar + floating bottom bar (Home, Stock, Retailers, Prices)
 * with the + button (see BottomBar.jsx). Laptop/desktop (lg): coffee side
 * menu in groups and a top bar with "+ New" (see SideBar.jsx).
 */
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
    BarChart3, Boxes, FileText, Home, IndianRupee, LogOut, Menu, ReceiptIndianRupee, Settings, ShoppingCart,
    Store, Tags, Truck, Wallet, Wrench,
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/shared/ui/sheet';
import { cn } from '@/shared/lib/utils';
import { useShop } from '@/shared/api/queries';
import { saveBrand } from '@/shared/lib/brand';
import BottomBar from './BottomBar';
import { DesktopTopBar, SideBar } from './SideBar';

// The + button order (client's order). Change the order here only.
export const QUICK_ACTIONS = [
    { name: 'New sale', href: '/sales/new', Icon: ShoppingCart },
    { name: 'New repair', href: '/repairs/new', Icon: Wrench },
    { name: 'Add expense', href: '/expenses/new', Icon: ReceiptIndianRupee },
    { name: 'New purchase', href: '/purchases/new', Icon: Truck },
    { name: 'Receive payment', href: '/payments/receive', Icon: IndianRupee },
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

// Computer side menu, in groups.
const byName = (n) => NAV.find((x) => x.name === n);
const NAV_GROUPS = [
    { title: 'DAILY', items: ['Home', 'Repairs', 'Bills'].map(byName) },
    { title: 'PEOPLE', items: ['Retailers', 'Suppliers'].map(byName) },
    { title: 'STOCK', items: ['Stock', 'Prices'].map(byName) },
    { title: 'MONEY', items: ['Money', 'Reports'].map(byName) },
    { title: 'SETUP', items: ['Settings'].map(byName) },
];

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
            {/* Side menu (laptop / desktop) */}
            <SideBar groups={NAV_GROUPS} isActive={isActive} pathname={location.pathname} shop={shop} onLogout={onLogout} />

            <div className="flex-1 flex flex-col min-w-0">
                {/* Top bar (mobile) */}
                <header className="lg:hidden flex items-center justify-between h-14 px-4 bg-card border-b border-border flex-shrink-0 z-30">
                    <Link to="/" replace className="min-w-0">
                        <span className="text-lg font-extrabold tracking-tight">RepairStock</span>
                    </Link>
                    <div className="flex items-center gap-1">
                        <button aria-label="Menu" onClick={() => setMenuOpen(true)} className="pressable w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground">
                            <Menu size={22} />
                        </button>
                    </div>
                </header>
                <DesktopTopBar quickActions={QUICK_ACTIONS} onPick={navigate} />

                <main className="flex-1 overflow-y-auto">
                    <div className={cn('page-enter p-4 lg:p-8 lg:pb-10 max-w-7xl mx-auto', isForm ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]' : 'pb-[calc(7rem+env(safe-area-inset-bottom))]')}>{children}</div>
                </main>
            </div>

            {/* Menu sheet (mobile) */}
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetContent side="right" className="w-72">
                    <SheetHeader><SheetTitle>{shop?.shop_name || 'RepairStock'}</SheetTitle></SheetHeader>
                    <div className="mt-4">{navList}</div>
                </SheetContent>
            </Sheet>

            {/* Bottom bar + quick actions (phone) */}
            {!isForm && (
                <BottomBar tabs={DOCK} activeHref={DOCK.find((t) => isActive(location.pathname, t.href))?.href}
                    quickActions={QUICK_ACTIONS} open={fabOpen} setOpen={setFabOpen} onPick={navigate} />
            )}
        </div>
    );
}
