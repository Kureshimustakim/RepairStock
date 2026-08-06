/**
 * Staff Interface Layout
 *
 * Sidebar is always hidden. Hamburger (☰) opens a slide-out drawer from the left.
 * Same behavior on desktop and mobile.
 */

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    BarChart3, Users, Package, Wrench, ShoppingCart,
    CreditCard, Settings, LogOut, Bell,
    Home, Smartphone, Truck, ShoppingBag, RefreshCw, Building2,
    Menu, X, Clock, TrendingUp, AlertCircle,
} from 'lucide-react';
import { axiosInstance } from '../../App';

/* ── Navigation ─────────────────────────────────────────────── */
const NAV = [
    { name: 'Dashboard', href: '/staff/dashboard', Icon: Home },
    { name: 'Repairs', href: '/staff/repairs', Icon: Wrench, badge: 'new' },
    { name: 'Inventory', href: '/staff/inventory', Icon: Package },
    { name: 'Sales', href: '/staff/sales', Icon: ShoppingCart },
    { name: 'Purchases', href: '/staff/purchases', Icon: Truck },
    { name: 'Orders', href: '/staff/orders', Icon: ShoppingBag },
    { name: 'Customers', href: '/staff/customers', Icon: Users },
    { name: 'Suppliers', href: '/staff/suppliers', Icon: Building2 },
    { name: 'Payments', href: '/staff/payments', Icon: CreditCard },
    { name: 'RMAs', href: '/staff/rmas', Icon: RefreshCw },
    { name: 'Reports', href: '/staff/reports', Icon: BarChart3 },
    { name: 'Ledger', href: '/staff/ledger', Icon: BarChart3 },
    { name: 'Settings', href: '/staff/settings', Icon: Settings },
];

/* ── Main component ─────────────────────────────────────────── */
const StaffLayout = ({ user, children, onLogout }) => {
    const location = useLocation();
    const [drawerOpen, setDrawerOpen] = useState(false);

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

    // Close drawer on route change
    useEffect(() => { setDrawerOpen(false); }, [location.pathname]);

    // Close dropdowns on outside click
    useEffect(() => {
        if (!showNotifications && !showProfile) return;
        const handler = (e) => {
            if (showNotifications && !e.target.closest('[data-notifications]')) setShowNotifications(false);
            if (showProfile && !e.target.closest('[data-profile]')) setShowProfile(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showNotifications, showProfile]);

    const isActive = (path) => location.pathname === path;

    return (
        <div className="flex flex-col h-dvh bg-gray-50 overflow-hidden">
            {/* ═══ TOP BAR ═══ */}
            <header className="flex items-center justify-between h-[64px] px-5 lg:px-8 bg-white border-b border-gray-200/80 flex-shrink-0 z-30">
                <div className="flex items-center gap-4">
                    {/* Hamburger */}
                    <button
                        aria-label="Open menu"
                        onClick={() => setDrawerOpen(true)}
                        className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors text-gray-600"
                    >
                        <Menu size={22} />
                    </button>

                    {/* Logo + App Name */}
                    <Link to="/staff/dashboard" className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center shadow-sm">
                            <svg width="18" height="18" viewBox="0 0 32 32" fill="none">
                                <polygon points="16,4 28,27 4,27" fill="white" />
                            </svg>
                        </div>
                        <div className="hidden sm:flex flex-col leading-none">
                            <span className="text-[16px] font-bold text-gray-900 tracking-tight">RepairStock</span>
                            <span className="text-[11px] text-gray-400 font-medium">Real Mobile Care</span>
                        </div>
                    </Link>

                    {/* Breadcrumb separator + Page title */}
                    <div className="hidden md:flex items-center gap-2 ml-3 pl-4 border-l border-gray-200">
                        <span className="text-[15px] font-semibold text-gray-700">
                            {NAV.find(n => isActive(n.href))?.name ?? 'Dashboard'}
                        </span>
                    </div>
                </div>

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
                <div className="p-4 lg:p-8 max-w-7xl mx-auto">
                    {children}
                </div>
            </main>

            {/* ═══ DRAWER OVERLAY ═══ */}
            {drawerOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 animate-in fade-in-0 duration-200"
                    onClick={() => setDrawerOpen(false)}
                />
            )}

            {/* ═══ DRAWER ═══ */}
            <aside
                className={`fixed top-0 left-0 bottom-0 z-50 w-[280px] bg-gray-900 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${drawerOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
            >
                {/* Drawer header */}
                <div className="flex items-center justify-between h-16 px-5 border-b border-white/10 flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                            <svg width="14" height="14" viewBox="0 0 32 32" fill="none">
                                <polygon points="16,4 28,27 4,27" fill="black" />
                            </svg>
                        </div>
                        <span className="text-white font-bold text-base">RepairStock</span>
                    </div>
                    <button
                        aria-label="Close menu"
                        onClick={() => setDrawerOpen(false)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 text-gray-400 hover:text-white transition-colors"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Nav links */}
                <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
                    {NAV.map((item) => {
                        const active = isActive(item.href);
                        return (
                            <Link
                                key={item.href}
                                to={item.href}
                                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${active
                                    ? 'bg-blue-500/20 text-blue-300 border-l-[3px] border-blue-400'
                                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200 border-l-[3px] border-transparent'
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <item.Icon size={18} className={active ? 'text-blue-400' : ''} />
                                    <span>{item.name}</span>
                                </div>
                                {item.badge && (
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-orange-500 text-white rounded-full">
                                        {item.badge}
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                {/* User section */}
                <div className="px-3 py-4 border-t border-white/10">
                    <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/5">
                        <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">
                            {user?.username?.charAt(0).toUpperCase()}
                        </div>
                        <div className="overflow-hidden">
                            <p className="text-sm font-semibold text-gray-200 truncate">{user?.full_name || user?.username}</p>
                            <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    );
};

export default StaffLayout;
