/**
 * Staff Interface Layout
 *
 * Navigation is a floating, detached bottom bar (always visible, no hamburger)
 * with a raised center "+" button that pops out Repairs/Sales/Payments/Purchases.
 */

import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    BarChart3, Users, Package, Wrench, ShoppingCart,
    CreditCard, Settings, UserCog, LogOut, Bell,
    Home, Truck, Plus, X, UserPlus, Store,
} from 'lucide-react';
import { axiosInstance } from '../../App';
import { isInProgress, isOverdue } from '../../features/repairs/utils/repairStatus';

/* ── Navigation ─────────────────────────────────────────────── */
const DOCK_NAV = [
    { name: 'Dashboard', href: '/staff/dashboard', Icon: Home },
    { name: 'Inventory', href: '/staff/inventory', Icon: Package },
    { name: 'Parties', href: '/staff/customers', Icon: Users },
    { name: 'Reports', href: '/staff/reports', Icon: BarChart3 },
];

// Default FAB pop-out — used on Dashboard and as the fallback for any page
// without its own dedicated set below.
const DASHBOARD_ACTIONS = [
    { name: 'Sales', href: '/staff/sales', Icon: ShoppingCart, kind: 'nav' },
    { name: 'Repairs', href: '/staff/repairs', Icon: Wrench, kind: 'nav' },
    { name: 'Payments', href: '/staff/payments', Icon: CreditCard, kind: 'nav' },
    { name: 'Purchases', href: '/staff/purchases', Icon: Truck, kind: 'nav' },
];

// Page-specific FAB pop-outs. 'event' actions dispatch a namespaced window
// CustomEvent instead of navigating, so the current page's own dialog opens
// in place (see Products.jsx / Parties.js listeners).
const FAB_ROUTES = [
    {
        path: '/staff/inventory',
        actions: [
            { name: 'Add Product', Icon: Package, kind: 'event', event: 'repairstock:add-product' },
        ],
    },
    {
        path: '/staff/customers',
        actions: [
            { name: 'Add Walk-in', Icon: UserPlus, kind: 'event', event: 'repairstock:add-customer', detail: { type: 'walk_in' } },
            { name: 'Add Retailer', Icon: UserPlus, kind: 'event', event: 'repairstock:add-customer', detail: { type: 'retailer' } },
            { name: 'Add Supplier', Icon: Truck, kind: 'event', event: 'repairstock:add-supplier' },
        ],
    },
    {
        path: '/staff/sales',
        actions: [
            { name: 'New Sale', Icon: ShoppingCart, kind: 'event', event: 'repairstock:new-sale' },
        ],
    },
    {
        path: '/staff/repairs',
        actions: [
            { name: 'New Ticket', Icon: Wrench, kind: 'event', event: 'repairstock:new-ticket' },
        ],
    },
    {
        path: '/staff/purchases',
        actions: [
            { name: 'New Purchase', Icon: Truck, kind: 'event', event: 'repairstock:new-purchase' },
        ],
    },
    {
        path: '/staff/payments',
        actions: [
            { name: 'Record Payment', Icon: CreditCard, kind: 'event', event: 'repairstock:record-payment' },
        ],
    },
];

// e.g. "Real Mobile Care" -> "RM", single-word names -> first 2 letters
function shopInitials(name) {
    const words = (name || '').trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return 'RS';
}

/* ── Main component ─────────────────────────────────────────── */
const StaffLayout = ({ user, children, onLogout }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const [fabOpen, setFabOpen] = useState(false);

    const [notifications, setNotifications] = useState([]);
    const [showNotifications, setShowNotifications] = useState(false);
    const [notificationsRead, setNotificationsRead] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const [shopProfile, setShopProfile] = useState(null);

    useEffect(() => {
        axiosInstance.get('/shop/profile').then(r => setShopProfile(r.data)).catch(() => { });
    }, []);

    useEffect(() => {
        const loadNotifications = async () => {
            const notifs = [];
            try {
                const { data: stats } = await axiosInstance.get('/dashboard/stats');
                if (stats?.low_stock_count > 0) {
                    notifs.push({ id: 'low-stock', message: `${stats.low_stock_count} product(s) are low on stock`, type: 'warning' });
                }
                if (stats?.pending_credits > 0) {
                    notifs.push({ id: 'pending-credits', message: `₹${stats.pending_credits.toLocaleString()} owed to suppliers`, type: 'info' });
                }
                if (stats?.pending_dues > 0) {
                    notifs.push({ id: 'pending-dues', message: `₹${stats.pending_dues.toLocaleString()} in pending customer dues`, type: 'alert' });
                }
            } catch { /* best-effort */ }

            try {
                const { data: jobs = [] } = await axiosInstance.get('/repair-jobs');
                const urgentCount = jobs.filter(j => j.is_urgent && isInProgress(j.status)).length;
                const overdueCount = jobs.filter(j => isOverdue(j)).length;
                if (urgentCount > 0) {
                    notifs.push({ id: 'urgent-repairs', message: `${urgentCount} urgent repair(s) still in progress`, type: 'alert' });
                }
                if (overdueCount > 0) {
                    notifs.push({ id: 'overdue-repairs', message: `${overdueCount} repair(s) overdue for delivery`, type: 'alert' });
                }
            } catch { /* best-effort */ }

            try {
                const { data: purchases = [] } = await axiosInstance.get('/purchases');
                const overdueInvoices = purchases.filter(p =>
                    p.due_amount > 0 && p.due_date && new Date(p.due_date) < new Date().setHours(0, 0, 0, 0)
                );
                if (overdueInvoices.length > 0) {
                    notifs.push({ id: 'overdue-invoices', message: `${overdueInvoices.length} supplier invoice(s) overdue`, type: 'warning' });
                }
            } catch { /* best-effort */ }

            try {
                const { data: orders = [] } = await axiosInstance.get('/orders/all');
                const pendingOrders = orders.filter(o => o.status === 'Pending');
                if (pendingOrders.length > 0) {
                    notifs.push({ id: 'pending-orders', message: `${pendingOrders.length} retailer order(s) awaiting approval`, type: 'info' });
                }
            } catch { /* best-effort */ }

            setNotifications(notifs);
        };
        loadNotifications();
    }, []);

    // Close the FAB popout on route change
    useEffect(() => { setFabOpen(false); }, [location.pathname]);

    // Close dropdowns/FAB on outside click
    useEffect(() => {
        if (!showNotifications && !showProfile && !fabOpen) return;
        const handler = (e) => {
            if (showNotifications && !e.target.closest('[data-notifications]')) setShowNotifications(false);
            if (showProfile && !e.target.closest('[data-profile]')) setShowProfile(false);
            if (fabOpen && !e.target.closest('[data-fab]')) setFabOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showNotifications, showProfile, fabOpen]);

    const isActive = (path) => location.pathname === path;

    const goTo = (href) => {
        setFabOpen(false);
        navigate(href);
    };

    const fabActions = FAB_ROUTES.find(r => r.path === location.pathname)?.actions ?? DASHBOARD_ACTIONS;

    const runFabAction = (action) => {
        setFabOpen(false);
        if (action.kind === 'nav') {
            navigate(action.href);
        } else {
            window.dispatchEvent(new CustomEvent(action.event, { detail: action.detail }));
        }
    };

    return (
        <div className="flex flex-col h-dvh bg-background overflow-hidden">
            {/* ═══ TOP BAR ═══ */}
            <header className="flex items-center justify-between h-[64px] px-5 lg:px-8 bg-card border-b border-border flex-shrink-0 z-30">
                <span className="text-xl font-extrabold text-foreground tracking-tight">
                    RepairStock
                </span>

                <div className="flex items-center gap-2">
                    {/* Notifications */}
                    <div className="relative" data-notifications>
                        <button
                            aria-label="Notifications"
                            onClick={() => { setShowNotifications(v => !v); setNotificationsRead(true); }}
                            className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors text-muted-foreground"
                        >
                            <Bell size={20} />
                            {notifications.length > 0 && !notificationsRead && (
                                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-card" />
                            )}
                        </button>

                        {showNotifications && (
                            <div className="absolute top-full right-0 mt-2 w-72 bg-card rounded-xl shadow-xl border border-border z-50 overflow-hidden">
                                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                                    <span className="font-semibold text-sm text-foreground">Notifications</span>
                                    {notifications.length > 0 && (
                                        <span className="text-xs font-semibold bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{notifications.length}</span>
                                    )}
                                </div>
                                <div className="max-h-56 overflow-y-auto">
                                    {notifications.length === 0 ? (
                                        <p className="text-center text-muted-foreground text-sm py-6">No notifications</p>
                                    ) : notifications.map(n => (
                                        <div key={n.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-border last:border-0">
                                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${n.type === 'warning' ? 'bg-amber-400' : n.type === 'alert' ? 'bg-red-400' : 'bg-blue-400'}`} />
                                            <span className="text-sm text-foreground">{n.message}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* User avatar + dropdown */}
                    <div className="relative" data-profile>
                        <button
                            aria-label="Profile menu"
                            onClick={() => setShowProfile(v => !v)}
                            className="w-10 h-10 rounded-full bg-foreground text-background flex items-center justify-center text-sm font-bold hover:ring-2 hover:ring-border transition-all"
                        >
                            {shopInitials(shopProfile?.shop_name)}
                        </button>

                        {showProfile && (
                            <div className="absolute top-full right-0 mt-2 w-64 bg-card rounded-xl shadow-xl border border-border z-50 overflow-hidden">
                                <div className="px-4 py-3 border-b border-border">
                                    <p className="font-semibold text-sm text-foreground">{shopProfile?.shop_name || 'RepairStock'}</p>
                                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                                    <span className="inline-block mt-1 text-[10px] font-semibold uppercase tracking-wide bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                                        {user?.role}
                                    </span>
                                </div>

                                <div className="p-1">
                                    <Link
                                        to="/staff/settings"
                                        onClick={() => setShowProfile(false)}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg transition-colors"
                                    >
                                        <UserCog size={14} />
                                        User Management
                                    </Link>
                                    {user?.role === 'admin' && (
                                        <Link
                                            to="/staff/shop-profile"
                                            onClick={() => setShowProfile(false)}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg transition-colors"
                                        >
                                            <Store size={14} />
                                            Shop Profile
                                        </Link>
                                    )}
                                    <Link
                                        to="/staff/preferences"
                                        onClick={() => setShowProfile(false)}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg transition-colors"
                                    >
                                        <Settings size={14} />
                                        Settings
                                    </Link>
                                    <button
                                        onClick={onLogout}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                    >
                                        <LogOut size={14} />
                                        Logout
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* ═══ PAGE CONTENT ═══ */}
            <main className="flex-1 overflow-y-auto">
                <div className="p-4 pb-[calc(7rem+env(safe-area-inset-bottom))] lg:p-8 lg:pb-[calc(7rem+env(safe-area-inset-bottom))] max-w-7xl mx-auto">
                    {children}
                </div>
            </main>

            {/* ═══ FAB BACKDROP ═══ */}
            {fabOpen && (
                <div className="fixed inset-0 z-40 bg-black/30 animate-in fade-in-0 duration-200" />
            )}

            {/* ═══ FLOATING BOTTOM BAR + CENTER FAB ═══ */}
            <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-4 z-50 max-w-md mx-auto" data-fab>
                {/* Pop-out actions */}
                {fabOpen && (
                    <div className="absolute left-1/2 bottom-full -translate-x-1/2 mb-10 flex flex-col-reverse items-center gap-3">
                        {fabActions.map((action) => (
                            <button
                                key={action.name}
                                onClick={() => runFabAction(action)}
                                className="flex items-center gap-2 pl-3 pr-4 py-2.5 rounded-full bg-card shadow-lg border border-border text-sm font-semibold text-foreground hover:bg-muted whitespace-nowrap animate-in fade-in-0 zoom-in-95 duration-150"
                            >
                                <action.Icon size={16} className="text-[#7c3aed]" />
                                {action.name}
                            </button>
                        ))}
                    </div>
                )}

                {/* Bar */}
                <div className="relative flex items-center justify-between h-16 px-6 rounded-full bg-card shadow-xl border border-border">
                    {DOCK_NAV.slice(0, 2).map((item) => (
                        <Link
                            key={item.href}
                            to={item.href}
                            className={`flex flex-col items-center gap-0.5 px-2 ${isActive(item.href) ? 'text-[#7c3aed]' : 'text-muted-foreground'}`}
                        >
                            <item.Icon size={20} />
                            <span className="text-[10px] font-medium">{item.name}</span>
                        </Link>
                    ))}

                    {/* Spacer for the raised center FAB */}
                    <div className="w-14 flex-shrink-0" />

                    {DOCK_NAV.slice(2).map((item) => (
                        <Link
                            key={item.href}
                            to={item.href}
                            className={`flex flex-col items-center gap-0.5 px-2 ${isActive(item.href) ? 'text-[#7c3aed]' : 'text-muted-foreground'}`}
                        >
                            <item.Icon size={20} />
                            <span className="text-[10px] font-medium">{item.name}</span>
                        </Link>
                    ))}

                    {/* Center FAB */}
                    <button
                        aria-label={fabOpen ? 'Close quick actions' : 'Open quick actions'}
                        onClick={() => setFabOpen(v => !v)}
                        className="absolute left-1/2 -top-6 -translate-x-1/2 w-14 h-14 rounded-full bg-gradient-to-r from-[#7c3aed] to-[#4f46e5] hover:from-[#6d28d9] hover:to-[#4338ca] shadow-lg flex items-center justify-center text-white transition-colors"
                    >
                        {fabOpen ? <X size={24} /> : <Plus size={24} />}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StaffLayout;
