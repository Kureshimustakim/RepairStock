/**
 * Mobile: each screen's own header (☰ opens the page menu) + floating bottom bar (Home, Stock, Retailers, Prices)
 * with the + button (see BottomBar.jsx). Laptop/desktop (lg): one top bar
 * with the pages as pills, search, "+ New" and the shop menu (see TopBar.jsx).
 */
import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
    BarChart3, Boxes, FileText, Home, IndianRupee, LogOut, ReceiptIndianRupee, Settings, ShoppingCart,
    Store, Tags, Truck, Wallet, Wrench,
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/shared/ui/sheet';
import { cn } from '@/shared/lib/utils';
import { useShop } from '@/shared/api/queries';
import { saveBrand } from '@/shared/lib/brand';
import { MenuContext } from '@/shared/lib/menu';
import { UpdateBanner } from '@/shared/components';
import BottomBar from './BottomBar';
import { DesktopTopBar } from './TopBar';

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

// Computer top bar order
const TOP_NAV = ['Home', 'Repairs', 'Bills', 'Retailers', 'Suppliers', 'Stock', 'Prices', 'Money', 'Reports', 'Settings']
    .map((n) => NAV.find((x) => x.name === n));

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

    // A moment after a screen opens it is "settled": rows that appear later
    // (filters, search, refresh) show at once instead of sliding in.
    const [settled, setSettled] = useState(false);
    useEffect(() => {
        setFabOpen(false); setMenuOpen(false); setSettled(false);
        const t = setTimeout(() => setSettled(true), 700);
        return () => clearTimeout(t);
    }, [location.pathname]);
    useEffect(() => { saveBrand(shop); }, [shop]); // shown on the login page

    const openMenu = useCallback(() => setMenuOpen(true), []);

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
        <MenuContext.Provider value={openMenu}>
        <div className="flex h-dvh bg-background overflow-hidden">
            <div className="flex-1 flex flex-col min-w-0">
                <DesktopTopBar nav={TOP_NAV} isActive={isActive} shop={shop} quickActions={QUICK_ACTIONS} onPick={navigate} onLogout={onLogout} />

                <main className="flex-1 overflow-y-auto">
                    <div className={cn('page-enter', settled && 'settled', 'p-4 lg:px-8 lg:pt-3 lg:pb-10 max-w-[1400px] mx-auto', isForm ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]' : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]')}>{!isForm && <UpdateBanner />}{children}</div>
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
        </MenuContext.Provider>
    );
}
