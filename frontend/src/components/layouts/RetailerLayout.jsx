/**
 * Retailer Portal Layout
 * B2B self-service interface for retailers to view stock, place orders, and track repairs
 * Focused on simplicity and quick navigation
 */

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { axiosInstance } from '../../App';
import {
    ShoppingCart, Package, FileText, Wrench, Settings,
    LogOut, Menu, X, Bell, Home, Store, MessageSquare,
    CreditCard, History, MoreVertical
} from 'lucide-react';
import { Button } from '../ui/button';

const RetailerLayout = ({ user, children, onLogout }) => {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [balance, setBalance] = useState(null);
    const [pendingOrders, setPendingOrders] = useState(null);
    const [showProfile, setShowProfile] = useState(false);
    const location = useLocation();

    useEffect(() => {
        axiosInstance.get('/retailer/credit-balance')
            .then(res => setBalance(res.data))
            .catch(() => { });
        axiosInstance.get('/retailer/orders')
            .then(res => {
                const pending = res.data.filter(o => o.status === 'Pending').length;
                setPendingOrders(pending);
            })
            .catch(() => { });
    }, []);

    // Close profile dropdown on outside click
    useEffect(() => {
        if (!showProfile) return;
        const handler = (e) => {
            if (!e.target.closest('[data-profile-retailer]')) setShowProfile(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showProfile]);

    const navigation = [
        { name: 'Dashboard', href: '/retailer/dashboard', icon: Home },
        { name: 'Shop Catalog', href: '/retailer/products', icon: Package },
        { name: 'My Orders', href: '/retailer/orders', icon: ShoppingCart },
        { name: 'Ledger', href: '/retailer/ledger', icon: History },
        { name: 'Repair Service', href: '/retailer/repairs', icon: Wrench },
        { name: 'Invoices', href: '/retailer/invoices', icon: FileText },
    ];

    const isActive = (path) => location.pathname === path;

    return (
        <div className="min-h-screen bg-neutral-50">
            {/* Navigation Bar */}
            <header className="bg-white border-b border-neutral-200 shadow-sm sticky top-0 z-40">
                <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    {/* Logo & Brand */}
                    <Link to="/retailer/dashboard" className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center">
                            <svg width="18" height="18" viewBox="0 0 32 32" fill="none">
                                <polygon points="16,4 28,27 4,27" fill="white" />
                            </svg>
                        </div>
                        <div className="hidden sm:block">
                            <h1 className="text-lg font-bold text-gray-900">RepairStock</h1>
                            <p className="text-xs text-gray-500">Real Mobile Care</p>
                        </div>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav className="hidden lg:flex items-center space-x-1">
                        {navigation.map((item) => (
                            <Link
                                key={item.href}
                                to={item.href}
                                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center space-x-2 ${isActive(item.href)
                                    ? 'text-blue-600 bg-blue-50'
                                    : 'text-gray-700 hover:text-blue-600 hover:bg-gray-50'
                                    }`}
                            >
                                <item.icon size={18} />
                                <span>{item.name}</span>
                            </Link>
                        ))}
                    </nav>

                    {/* Right Actions */}
                    <div className="flex items-center space-x-2 sm:space-x-4">
                        {/* User avatar + dropdown */}
                        <div className="relative flex items-center gap-3 pl-2 ml-2 border-l border-gray-200" data-profile-retailer>
                            <div className="hidden sm:flex flex-col items-end leading-tight">
                                <span className="text-sm font-bold text-gray-900">{user?.full_name || user?.username}</span>
                                <span className="text-[11px] text-gray-500">@{user?.username}</span>
                            </div>
                            <button
                                aria-label="Profile menu"
                                onClick={() => setShowProfile(v => !v)}
                                className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center text-white text-sm font-bold hover:ring-2 hover:ring-gray-300 transition-all"
                            >
                                {user?.username?.charAt(0).toUpperCase()}
                            </button>

                            {showProfile && (
                                <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
                                    <div className="px-4 py-3 border-b border-gray-100">
                                        <p className="font-semibold text-sm text-gray-900">{user?.full_name || user?.username}</p>
                                        <p className="text-xs text-gray-500">{user?.email}</p>
                                        <span className="inline-block mt-1 text-[10px] font-semibold uppercase tracking-wide bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                                            Retailer
                                        </span>
                                    </div>
                                    <div className="p-1">
                                        <Link
                                            to="/retailer/account"
                                            onClick={() => setShowProfile(false)}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                                        >
                                            <Settings size={14} />
                                            Account Settings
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

                        {/* Mobile Menu Toggle */}
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="lg:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-700"
                        >
                            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                    </div>
                </div>

                {/* Mobile Navigation */}
                {mobileMenuOpen && (
                    <div className="lg:hidden border-t border-gray-200 bg-white">
                        <nav className="px-4 py-3 space-y-2">
                            {navigation.map((item) => (
                                <Link
                                    key={item.href}
                                    to={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={`block px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${isActive(item.href)
                                        ? 'text-blue-600 bg-blue-50'
                                        : 'text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    <item.icon size={18} />
                                    <span>{item.name}</span>
                                </Link>
                            ))}
                        </nav>
                    </div>
                )}
            </header>

            {/* Quick Info Bar */}
            <div className="bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Pending Orders</p>
                            <p className="text-lg font-bold text-gray-900">
                                {pendingOrders === null ? '—' : pendingOrders}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Outstanding Balance</p>
                            <p className="text-lg font-bold text-red-600">
                                {balance ? `₹${(balance.total_outstanding ?? 0).toFixed(2)}` : '—'}
                            </p>
                        </div>
                        <div className="hidden md:block">
                            <p className="text-xs text-gray-500 font-medium">Total Orders</p>
                            <p className="text-lg font-bold text-gray-900">
                                {balance ? balance.order_count : '—'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {children}
            </main>

            {/* Footer */}
            <footer className="bg-neutral-900 text-neutral-300 mt-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
                        <div>
                            <h3 className="text-white font-semibold mb-4">Shop</h3>
                            <ul className="space-y-2 text-sm">
                                <li><a href="#" className="hover:text-white transition">Browse Catalog</a></li>
                                <li><a href="#" className="hover:text-white transition">Pricing</a></li>
                                <li><a href="#" className="hover:text-white transition">New Arrivals</a></li>
                            </ul>
                        </div>
                        <div>
                            <h3 className="text-white font-semibold mb-4">Support</h3>
                            <ul className="space-y-2 text-sm">
                                <li><a href="#" className="hover:text-white transition">Contact Us</a></li>
                                <li><a href="#" className="hover:text-white transition">FAQ</a></li>
                                <li><a href="#" className="hover:text-white transition">Returns</a></li>
                            </ul>
                        </div>
                        <div>
                            <h3 className="text-white font-semibold mb-4">Account</h3>
                            <ul className="space-y-2 text-sm">
                                <li><a href="#" className="hover:text-white transition">Profile</a></li>
                                <li><a href="#" className="hover:text-white transition">Billing</a></li>
                                <li><a href="#" className="hover:text-white transition">History</a></li>
                            </ul>
                        </div>
                        <div>
                            <h3 className="text-white font-semibold mb-4">Legal</h3>
                            <ul className="space-y-2 text-sm">
                                <li><a href="#" className="hover:text-white transition">Terms</a></li>
                                <li><a href="#" className="hover:text-white transition">Privacy</a></li>
                                <li><a href="#" className="hover:text-white transition">Cookies</a></li>
                            </ul>
                        </div>
                    </div>
                    <div className="border-t border-neutral-700 pt-8 flex flex-col md:flex-row justify-between items-center">
                        <p className="text-sm">© 2025 RepairStock. All rights reserved.</p>
                        <div className="flex space-x-6 mt-4 md:mt-0">
                            <a href="#" className="text-neutral-400 hover:text-white transition">Twitter</a>
                            <a href="#" className="text-neutral-400 hover:text-white transition">LinkedIn</a>
                            <a href="#" className="text-neutral-400 hover:text-white transition">Facebook</a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default RetailerLayout;
