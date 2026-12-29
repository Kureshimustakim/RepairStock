/**
 * Mobile: each screen's own header (☰ opens the page menu) + floating bottom bar (Home, Repairs, Retailers, Stock)
 * with the + button (see BottomBar.jsx). Laptop/desktop (lg): one top bar
 * with the pages as pills, search, "+ New" and the shop menu (see TopBar.jsx).
 */
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    BarChart3, Boxes, FileText, Home, IndianRupee, ReceiptIndianRupee, Settings, ShoppingCart,
    Store, Tags, Truck, Wallet, Wrench,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { useShop } from '@/shared/api/queries';
import { saveBrand } from '@/shared/lib/brand';
import { firstScreenShown } from '@/shared/lib/motion';
import { MenuContext } from '@/shared/hooks/useOpenMenu';
import { ErrorBoundary, UpdateBanner } from '@/shared/components';
import BottomBar from './BottomBar';
import PhoneMenu from './PhoneMenu';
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
    { name: 'Sales', href: '/bills', Icon: FileText },
    { name: 'Prices', href: '/prices', Icon: Tags },
    { name: 'Reports', href: '/reports', Icon: BarChart3 },
    { name: 'Settings', href: '/settings', Icon: Settings },
];

// Phone bottom bar: Home, Repairs, Retailers, Stock (Prices is a tab inside Stock)
const DOCK = [NAV[0], NAV[1], NAV[3], NAV[2]];
// Pages that light up another page's tab in the bottom bar
const DOCK_OF = { '/prices': '/stock' };

// Computer top bar order
const TOP_NAV = ['Home', 'Repairs', 'Sales', 'Retailers', 'Stock', 'Money', 'Suppliers', 'Prices', 'Reports']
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
    useEffect(firstScreenShown, []);

    const openMenu = useCallback(() => setMenuOpen(true), []);

    return (
        <MenuContext.Provider value={openMenu}>
        <div className="flex h-dvh bg-background overflow-hidden">
            <div className="flex-1 flex flex-col min-w-0">
                <DesktopTopBar nav={TOP_NAV} isActive={isActive} shop={shop} quickActions={QUICK_ACTIONS} onPick={navigate} onLogout={onLogout} />

                <main className="flex-1 overflow-y-auto lg:[scrollbar-gutter:stable_both-edges]">
                    <div className={cn('page-enter', settled && 'settled', 'p-4 lg:px-8 lg:pt-5 lg:pb-10 max-w-[1400px] mx-auto', isForm ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]' : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]')}>{!isForm && <UpdateBanner />}<ErrorBoundary resetKey={location.pathname}>{children}</ErrorBoundary></div>
                </main>
            </div>

            {/* Page menu (phone) */}
            <PhoneMenu open={menuOpen} onOpenChange={setMenuOpen} pages={NAV} isActive={isActive} pathname={location.pathname} shop={shop} onLogout={onLogout} />

            {/* Bottom bar + quick actions (phone) */}
            {!isForm && (
                <BottomBar tabs={DOCK} activeHref={DOCK_OF[location.pathname] || DOCK.find((t) => isActive(location.pathname, t.href))?.href}
                    quickActions={QUICK_ACTIONS} open={fabOpen} setOpen={setFabOpen} onPick={navigate} />
            )}
        </div>
        </MenuContext.Provider>
    );
}
