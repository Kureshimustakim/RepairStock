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
    CreditCard, Settings, LogOut, Bell,
    Home, Truck, Plus, X,
} from 'lucide-react';
import { axiosInstance } from '../../App';

/* ── Navigation ─────────────────────────────────────────────── */
const DOCK_NAV = [
    { name: 'Dashboard', href: '/staff/dashboard', Icon: Home },
    { name: 'Inventory', href: '/staff/inventory', Icon: Package },
    { name: 'Customers', href: '/staff/customers', Icon: Users },
    { name: 'Reports', href: '/staff/reports', Icon: BarChart3 },
];

const FAB_ACTIONS = [
    { name: 'Sales', href: '/staff/sales', Icon: ShoppingCart },
    { name: 'Repairs', href: '/staff/repairs', Icon: Wrench },
    { name: 'Payments', href: '/staff/payments', Icon: CreditCard },
    { name: 'Purchases', href: '/staff/purchases', Icon: Truck },
];

/* ── Main component ─────────────────────────────────────────── */
const StaffLayout = ({ user, children, onLogout }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const [fabOpen, setFabOpen] = useState(false);

    const [notifications, setNotifications] = useState([]);
    const [showNotifications, setShowNotifications] = useState(false);
    const [notificationsRead, setNotificationsRead] = useState(false);
    const [showProfile, setShowProfile] = useState(false);

    useEffect(() => {
        axiosInstance.get('/dashboard/stats').then(r => {
            const notifs = [];
            if (r.data?.low_stock_count > 0) {
                notifs.push({ id: 'low-stock', message: `${r.data.low_stock_count} product(s) are low on stock`, type: 'warning' });
            }
            if (r.data?.pending_credits > 0) {
                notifs.push({ id: 'pending-credits', message: `₹${r.data.pending_credits.toLocaleString()} owed to suppliers`, type: 'info' });
            }
            if (r.data?.pending_dues > 0) {
                notifs.push({ id: 'pending-dues', message: `₹${r.data.pending_dues.toLocaleString()} in pending customer dues`, type: 'alert' });
            }
            setNotifications(notifs);
        }).catch(() => { });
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

    return (
        <div className="flex flex-col h-dvh bg-gray-50 overflow-hidden">
            {/* ═══ TOP BAR ═══ */}
            <header className="flex items-center justify-between h-[64px] px-5 lg:px-8 bg-white border-b border-gray-200/80 flex-shrink-0 z-30">
                <span className="text-[15px] font-semibold text-gray-700">
                    {[...DOCK_NAV, ...FAB_ACTIONS].find(n => isActive(n.href))?.name ?? 'Dashboard'}
                </span>

                <div className="flex items-center gap-2">
                    {/* Notifications */}
                    <div className="relative" data-notifications>
                        <button
                            aria-label="Notifications"
                            onClick={() => { setShowNotifications(v => !v); setNotificationsRead(true); }}
                            className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors text-gray-600"
                        >
                            <Bell size={20} />
                            {notifications.length > 0 && !notificationsRead && (
                                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                            )}
                        </button>

                        {showNotifications && (
                            <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                                    <span className="font-semibold text-sm text-gray-900">Notifications</span>
                                    {notifications.length > 0 && (
                                        <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{notifications.length}</span>
                                    )}
                                </div>
                                <div className="max-h-56 overflow-y-auto">
                                    {notifications.length === 0 ? (
                                        <p className="text-center text-gray-400 text-sm py-6">No notifications</p>
                                    ) : notifications.map(n => (
                                        <div key={n.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-50 last:border-0">
                                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${n.type === 'warning' ? 'bg-amber-400' : n.type === 'alert' ? 'bg-red-400' : 'bg-blue-400'}`} />
                                            <span className="text-sm text-gray-700">{n.message}</span>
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
                            className="w-10 h-10 rounded-full bg-gray-900 flex items-center justify-center text-white text-sm font-bold hover:ring-2 hover:ring-gray-300 transition-all"
                        >
                            {user?.username?.charAt(0).toUpperCase()}
                        </button>

                        {showProfile && (
                            <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-100">
                                    <p className="font-semibold text-sm text-gray-900">{user?.full_name || user?.username}</p>
                                    <p className="text-xs text-gray-500">{user?.email}</p>
                                    <span className="inline-block mt-1 text-[10px] font-semibold uppercase tracking-wide bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                        {user?.role}
                                    </span>
                                </div>
                                <div className="p-1">
                                    <Link
                                        to="/staff/settings"
                                        onClick={() => setShowProfile(false)}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                                    >
                                        <Settings size={14} />
                                        Settings
                                    </Link>
                                    <button
                                        onClick={onLogout}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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
                <div className="p-4 pb-28 lg:p-8 lg:pb-28 max-w-7xl mx-auto">
                    {children}
                </div>
            </main>

            {/* ═══ FAB BACKDROP ═══ */}
            {fabOpen && (
                <div className="fixed inset-0 z-40 bg-black/30 animate-in fade-in-0 duration-200" />
            )}

            {/* ═══ FLOATING BOTTOM BAR + CENTER FAB ═══ */}
            <div className="fixed bottom-4 inset-x-4 z-50 max-w-md mx-auto" data-fab>
                {/* Pop-out actions */}
                {fabOpen && (
                    <div className="absolute left-1/2 bottom-full -translate-x-1/2 mb-10 flex flex-col-reverse items-center gap-3">
                        {FAB_ACTIONS.map((action) => (
                            <button
                                key={action.href}
                                onClick={() => goTo(action.href)}
                                className="flex items-center gap-2 pl-3 pr-4 py-2.5 rounded-full bg-white shadow-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 whitespace-nowrap animate-in fade-in-0 zoom-in-95 duration-150"
                            >
                                <action.Icon size={16} className="text-blue-600" />
                                {action.name}
                            </button>
                        ))}
                    </div>
                )}

                {/* Bar */}
                <div className="relative flex items-center justify-between h-16 px-6 rounded-full bg-white shadow-xl border border-gray-200">
                    {DOCK_NAV.slice(0, 2).map((item) => (
                        <Link
                            key={item.href}
                            to={item.href}
                            className={`flex flex-col items-center gap-0.5 px-2 ${isActive(item.href) ? 'text-blue-600' : 'text-gray-400'}`}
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
                            className={`flex flex-col items-center gap-0.5 px-2 ${isActive(item.href) ? 'text-blue-600' : 'text-gray-400'}`}
                        >
                            <item.Icon size={20} />
                            <span className="text-[10px] font-medium">{item.name}</span>
                        </Link>
                    ))}

                    {/* Center FAB */}
                    <button
                        aria-label={fabOpen ? 'Close quick actions' : 'Open quick actions'}
                        onClick={() => setFabOpen(v => !v)}
                        className="absolute left-1/2 -top-6 -translate-x-1/2 w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg flex items-center justify-center text-white transition-transform"
                    >
                        {fabOpen ? <X size={24} /> : <Plus size={24} />}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StaffLayout;
