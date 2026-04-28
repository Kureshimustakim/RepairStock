/**
 * Staff Interface Layout
 *
 * Desktop : collapsible sidebar — hamburger toggles icon-only (64px) ↔ full (220px)
 *           macOS-style magnification in collapsed mode
 * Mobile  : no sidebar — hamburger opens a slide-in drawer from the left
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    BarChart3, Users, Package, Wrench, ShoppingCart,
    CreditCard, Settings, LogOut, Bell,
    Home, Smartphone, Truck, ShoppingBag, RefreshCw, Building2,
    Menu, X, Clock, TrendingUp, AlertCircle,
} from 'lucide-react';
import { axiosInstance } from '../../App';

/* ── Design tokens ─────────────────────────────────────────── */
const SB_BG        = '#111827';
const SB_BORDER    = 'rgba(255,255,255,0.08)';
const SB_HOVER     = 'rgba(255,255,255,0.07)';
const SB_ACTIVE    = 'rgba(59,130,246,0.18)';
const ACCENT       = '#3b82f6';
const TEXT_ACTIVE  = '#93c5fd';
const TEXT_MUTED   = 'rgba(148,163,184,0.85)';
const AVATAR_BG    = '#2563eb';
const LABEL_BG     = 'rgba(10,14,28,0.95)';

const W_COLLAPSED  = 64;
const W_EXPANDED   = 224;

/* ── Dock magnification (collapsed desktop only) ─────────── */
const ITEM_H    = 48;
const MAX_SCALE = 1.55;
const SIGMA     = 75;

function gaussian(d) { return Math.exp(-(d * d) / (2 * SIGMA * SIGMA)); }
function getScale(centerY, mouseY) {
    if (mouseY === null) return 1;
    return 1 + (MAX_SCALE - 1) * gaussian(Math.abs(mouseY - centerY));
}

/* ── Navigation ─────────────────────────────────────────────── */
const NAV = [
    { name: 'Dashboard',  href: '/staff/dashboard',  Icon: Home },
    { name: 'Repairs',    href: '/staff/repairs',    Icon: Wrench,       badge: 'new' },
    { name: 'Inventory',  href: '/staff/inventory',  Icon: Package },
    { name: 'Sales',      href: '/staff/sales',      Icon: ShoppingCart },
    { name: 'Purchases',  href: '/staff/purchases',  Icon: Truck },
    { name: 'Orders',     href: '/staff/orders',     Icon: ShoppingBag },
    { name: 'Customers',  href: '/staff/customers',  Icon: Users },
    { name: 'Suppliers',  href: '/staff/suppliers',  Icon: Building2 },
    { name: 'Payments',   href: '/staff/payments',   Icon: CreditCard },
    { name: 'RMAs',       href: '/staff/rmas',       Icon: RefreshCw },
    { name: 'Reports',    href: '/staff/reports',    Icon: BarChart3 },
    { name: 'Settings',   href: '/staff/settings',   Icon: Settings },
];

/* ── Floating tooltip (collapsed desktop hover) ─────────────── */
function CollapsedTooltip({ label, badge, visible }) {
    return (
        <div style={{
            position: 'absolute',
            left: 'calc(100% + 10px)',
            top: '50%',
            transform: visible ? 'translateY(-50%) translateX(0)' : 'translateY(-50%) translateX(-6px)',
            opacity: visible ? 1 : 0,
            pointerEvents: 'none',
            transition: 'opacity 0.15s ease, transform 0.15s cubic-bezier(0.34,1.56,0.64,1)',
            display: 'flex', alignItems: 'center', gap: 6,
            zIndex: 9999, whiteSpace: 'nowrap',
        }}>
            <div style={{
                width: 6, height: 6, background: LABEL_BG,
                transform: 'rotate(45deg)',
                borderLeft: `1px solid ${SB_BORDER}`,
                borderBottom: `1px solid ${SB_BORDER}`,
                flexShrink: 0, marginRight: -4,
            }} />
            <div style={{
                background: LABEL_BG, border: `1px solid ${SB_BORDER}`,
                borderRadius: 8, padding: '5px 12px',
                fontSize: 13, fontWeight: 600, color: '#e2e8f0',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                display: 'flex', alignItems: 'center', gap: 7,
            }}>
                {label}
                {badge && (
                    <span style={{ padding: '1px 6px', fontSize: 10, fontWeight: 700, background: '#f97316', color: '#fff', borderRadius: 999 }}>
                        {badge}
                    </span>
                )}
            </div>
        </div>
    );
}

/* ── Main component ─────────────────────────────────────────── */
const StaffLayout = ({ user, children, onLogout }) => {
    const location = useLocation();

    // Desktop sidebar state — persisted, defaults to collapsed (icon-only)
    const [expanded, setExpanded] = useState(() => {
        try { return localStorage.getItem('sb_expanded') === 'true'; } catch { return false; }
    });

    // Mobile drawer
    const [mobileOpen, setMobileOpen] = useState(false);

    // Magnification (collapsed desktop)
    const navRef = useRef(null);
    const [mouseY, setMouseY]         = useState(null);
    const [hoveredIdx, setHoveredIdx] = useState(null);

    const [footerStats, setFooterStats] = useState(null);

    useEffect(() => {
        // Reset any stale expanded state from old sessions
        if (localStorage.getItem('sb_expanded') === null) {
            localStorage.setItem('sb_expanded', 'false');
        }
        axiosInstance.get('/dashboard/stats').then(r => setFooterStats(r.data)).catch(() => {});
    }, []);

    useEffect(() => { setMobileOpen(false); }, [location.pathname]);

    const toggle = () => {
        setExpanded(v => {
            localStorage.setItem('sb_expanded', String(!v));
            return !v;
        });
    };

    const isActive = (p) => location.pathname === p;

    const onMouseMove = useCallback((e) => {
        if (!navRef.current) return;
        setMouseY(e.clientY - navRef.current.getBoundingClientRect().top);
    }, []);

    const onMouseLeave = useCallback(() => { setMouseY(null); setHoveredIdx(null); }, []);

    /* ── Shared nav link (used in desktop sidebar & mobile drawer) ── */
    const NavLink = ({ item, idx, collapsed, onClick }) => {
        const active = isActive(item.href);
        const isHov  = hoveredIdx === idx;
        const scale  = collapsed ? getScale(idx * (ITEM_H + 4) + ITEM_H / 2, mouseY) : 1;

        return (
            <Link
                to={item.href}
                onClick={onClick}
                onMouseEnter={() => collapsed && setHoveredIdx(idx)}
                onMouseLeave={() => collapsed && setHoveredIdx(null)}
                title={collapsed ? item.name : undefined}
                style={{
                    position: 'relative',
                    display: 'flex', alignItems: 'center',
                    gap: collapsed ? 0 : 12,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    height: ITEM_H,
                    padding: collapsed ? 0 : '0 14px',
                    borderRadius: 10,
                    textDecoration: 'none',
                    background: active ? SB_ACTIVE : isHov ? SB_HOVER : 'transparent',
                    color: active ? TEXT_ACTIVE : TEXT_MUTED,
                    transition: 'background 0.15s, color 0.15s',
                    overflow: 'visible',
                    flexShrink: 0,
                }}
                onMouseOver={e => { if (!active) e.currentTarget.style.background = SB_HOVER; }}
                onMouseOut={e => { if (!active) e.currentTarget.style.background = active ? SB_ACTIVE : 'transparent'; }}
            >
                {/* Active accent bar */}
                {active && (
                    <div style={{
                        position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)',
                        width: 3, height: 20, borderRadius: '0 3px 3px 0',
                        background: ACCENT, boxShadow: '0 0 8px rgba(59,130,246,0.6)',
                    }} />
                )}

                {/* Icon */}
                <item.Icon size={19} style={{
                    flexShrink: 0,
                    color: active ? TEXT_ACTIVE : TEXT_MUTED,
                    transform: `scale(${scale})`,
                    transition: 'transform 0.15s cubic-bezier(0.34,1.56,0.64,1)',
                    filter: active ? 'drop-shadow(0 0 5px rgba(59,130,246,0.5))' : 'none',
                }} />

                {/* Label — only in expanded mode */}
                {!collapsed && (
                    <span style={{
                        fontSize: 14, fontWeight: active ? 600 : 500,
                        whiteSpace: 'nowrap', overflow: 'hidden',
                        opacity: 1, transition: 'opacity 0.2s',
                    }}>
                        {item.name}
                    </span>
                )}

                {/* Badge dot */}
                {item.badge && (
                    <span style={{
                        position: 'absolute',
                        top: collapsed ? 8 : '50%',
                        right: collapsed ? 8 : 12,
                        transform: collapsed ? 'none' : 'translateY(-50%)',
                        ...(collapsed
                            ? { width: 7, height: 7, borderRadius: '50%', background: '#f97316' }
                            : { padding: '1px 7px', fontSize: 10, fontWeight: 700, background: '#f97316', color: '#fff', borderRadius: 999 }
                        ),
                    }}>
                        {collapsed ? '' : item.badge}
                    </span>
                )}

                {/* Floating tooltip (collapsed only) */}
                {collapsed && <CollapsedTooltip label={item.name} badge={item.badge} visible={isHov} />}
            </Link>
        );
    };

    return (
        <div style={{ display: 'flex', height: '100dvh', background: '#f1f5f9', overflow: 'hidden' }}>
            <style>{`
                @keyframes slide-in-left {
                    from { transform: translateX(-100%); opacity: 0; }
                    to   { transform: translateX(0);     opacity: 1; }
                }
                @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
            `}</style>

            {/* ══════════════════════════════════════════════
                DESKTOP SIDEBAR (hidden on mobile)
            ══════════════════════════════════════════════ */}
            <aside
                className="hidden lg:flex"
                style={{
                    flexDirection: 'column',
                    width: expanded ? W_EXPANDED : W_COLLAPSED,
                    minWidth: expanded ? W_EXPANDED : W_COLLAPSED,
                    background: SB_BG,
                    borderRight: `1px solid ${SB_BORDER}`,
                    transition: 'width 0.25s cubic-bezier(0.4,0,0.2,1), min-width 0.25s cubic-bezier(0.4,0,0.2,1)',
                    overflow: 'hidden',
                    flexShrink: 0,
                    zIndex: 20,
                }}
            >
                {/* Logo row */}
                <div style={{
                    height: 56, flexShrink: 0,
                    display: 'flex', alignItems: 'center',
                    justifyContent: expanded ? 'flex-start' : 'center',
                    padding: expanded ? '0 16px' : 0,
                    gap: 10,
                    borderBottom: `1px solid ${SB_BORDER}`,
                }}>
                    <div style={{
                        width: 34, height: 34, borderRadius: 9, background: ACCENT, flexShrink: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 2px 12px rgba(59,130,246,0.4)',
                    }}>
                        <Smartphone size={17} color="#fff" />
                    </div>
                    {expanded && (
                        <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap' }}>
                            RepairStock
                        </span>
                    )}
                </div>

                {/* Nav items */}
                <nav
                    ref={navRef}
                    onMouseMove={!expanded ? onMouseMove : undefined}
                    onMouseLeave={!expanded ? onMouseLeave : undefined}
                    style={{
                        flex: 1, overflowY: 'auto', overflowX: 'hidden',
                        padding: '8px 8px',
                        display: 'flex', flexDirection: 'column', gap: 4,
                    }}
                >
                    {NAV.map((item, idx) => (
                        <NavLink key={item.href} item={item} idx={idx} collapsed={!expanded} />
                    ))}
                </nav>

                {/* User row */}
                <div style={{ padding: '10px 8px', borderTop: `1px solid ${SB_BORDER}` }}>
                    <div style={{
                        display: 'flex', alignItems: 'center',
                        gap: expanded ? 10 : 0,
                        justifyContent: expanded ? 'space-between' : 'center',
                        padding: expanded ? '8px 10px' : '8px 0',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.04)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{
                                width: 32, height: 32, borderRadius: '50%', background: AVATAR_BG, flexShrink: 0,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: '#fff', fontWeight: 700, fontSize: 13,
                            }}>
                                {user?.username?.charAt(0).toUpperCase()}
                            </div>
                            {expanded && (
                                <div style={{ overflow: 'hidden' }}>
                                    <p style={{ color: '#e2e8f0', fontWeight: 600, fontSize: 13, margin: 0, whiteSpace: 'nowrap' }}>
                                        {user?.full_name || user?.username}
                                    </p>
                                    <p style={{ color: '#64748b', fontSize: 11, margin: 0, textTransform: 'capitalize' }}>
                                        {user?.role}
                                    </p>
                                </div>
                            )}
                        </div>
                        <button
                            onClick={onLogout}
                            title="Logout"
                            style={{
                                padding: 6, borderRadius: 7, border: 'none',
                                background: 'transparent', color: '#f87171', cursor: 'pointer',
                                display: 'flex', alignItems: 'center',
                                transition: 'background 0.15s',
                                flexShrink: 0,
                            }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.12)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                            <LogOut size={15} />
                        </button>
                    </div>
                </div>
            </aside>

            {/* ══════════════════════════════════════════════
                MAIN CONTENT
            ══════════════════════════════════════════════ */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

                {/* Top bar */}
                <header style={{
                    background: '#fff',
                    borderBottom: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                    flexShrink: 0,
                }}>
                    <div style={{
                        height: 56, padding: '0 16px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            {/* Hamburger — works on both desktop and mobile */}
                            <button
                                onClick={() => {
                                    // On desktop → toggle sidebar
                                    // On mobile → open drawer
                                    if (window.innerWidth >= 1024) toggle();
                                    else setMobileOpen(true);
                                }}
                                style={{
                                    width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    borderRadius: 8, border: 'none', background: 'transparent',
                                    color: '#475569', cursor: 'pointer', transition: 'background 0.15s',
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                                <Menu size={20} />
                            </button>

                            {/* Page title (desktop) */}
                            <h1 className="hidden lg:block" style={{ fontSize: 15, fontWeight: 600, color: '#1e293b', margin: 0 }}>
                                {NAV.find(n => isActive(n.href))?.name ?? 'Dashboard'}
                            </h1>

                            {/* Logo (mobile) */}
                            <div className="flex lg:hidden" style={{ alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 28, height: 28, borderRadius: 7, background: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Smartphone size={14} color="#fff" />
                                </div>
                                <span style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>RepairStock</span>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <button style={{
                                position: 'relative', width: 36, height: 36,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                borderRadius: 8, border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer',
                            }}>
                                <Bell size={18} />
                                <span style={{ position: 'absolute', top: 7, right: 7, width: 6, height: 6, borderRadius: '50%', background: '#ef4444' }} />
                            </button>
                            <div style={{
                                width: 32, height: 32, borderRadius: '50%', background: AVATAR_BG,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: '#fff', fontSize: 12, fontWeight: 700,
                            }}>
                                {user?.username?.charAt(0).toUpperCase()}
                            </div>
                            <button
                                onClick={onLogout}
                                title="Logout"
                                style={{
                                    width: 36, height: 36,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    borderRadius: 8, border: 'none', background: 'transparent',
                                    color: '#f87171', cursor: 'pointer', transition: 'background 0.15s',
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                                <LogOut size={18} />
                            </button>
                        </div>
                    </div>
                </header>

                {/* Page content */}
                <main style={{ flex: 1, overflowY: 'auto', background: '#f1f5f9' }}>
                    <div className="p-4 lg:p-8">
                        {children}
                    </div>
                </main>

                {/* Footer stats — desktop only */}
                <div className="hidden lg:flex" style={{
                    background: '#fff', borderTop: '1px solid #e2e8f0',
                    padding: '10px 24px', flexShrink: 0,
                    alignItems: 'center', gap: 32, overflowX: 'auto',
                }}>
                    {[
                        { Icon: TrendingUp,  color: '#22c55e', label: "Today's Sales",  val: footerStats ? `₹${footerStats.total_sales_today.toLocaleString()}` : '—' },
                        { Icon: TrendingUp,  color: '#3b82f6', label: 'Monthly Sales',  val: footerStats ? `₹${footerStats.total_sales_month.toLocaleString()}` : '—' },
                        { Icon: AlertCircle, color: '#f59e0b', label: 'Low Stock',       val: footerStats ? footerStats.low_stock_count : '—' },
                        { Icon: Users,       color: '#8b5cf6', label: 'Customers',       val: footerStats ? footerStats.total_customers : '—' },
                        { Icon: Clock,       color: '#f87171', label: 'Pending Dues',    val: footerStats ? `₹${footerStats.pending_dues.toLocaleString()}` : '—' },
                    ].map(({ Icon, color, label, val }) => (
                        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                            <Icon size={15} style={{ color }} />
                            <div>
                                <p style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>{label}</p>
                                <p style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', margin: 0 }}>{val}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ══════════════════════════════════════════════
                MOBILE DRAWER (slide in from left)
            ══════════════════════════════════════════════ */}
            {mobileOpen && (
                <>
                    {/* Backdrop */}
                    <div
                        className="lg:hidden"
                        style={{
                            position: 'fixed', inset: 0, zIndex: 200,
                            background: 'rgba(0,0,0,0.55)',
                            animation: 'fade-in 0.2s ease both',
                        }}
                        onClick={() => setMobileOpen(false)}
                    />

                    {/* Drawer */}
                    <div
                        className="lg:hidden"
                        style={{
                            position: 'fixed', top: 0, left: 0, bottom: 0,
                            width: 272, zIndex: 210,
                            background: SB_BG,
                            display: 'flex', flexDirection: 'column',
                            animation: 'slide-in-left 0.28s cubic-bezier(0.34,1.2,0.64,1) both',
                            boxShadow: '4px 0 32px rgba(0,0,0,0.4)',
                        }}
                    >
                        {/* Drawer header */}
                        <div style={{
                            height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '0 16px', borderBottom: `1px solid ${SB_BORDER}`, flexShrink: 0,
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{ width: 32, height: 32, borderRadius: 8, background: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Smartphone size={15} color="#fff" />
                                </div>
                                <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: 16 }}>RepairStock</span>
                            </div>
                            <button
                                onClick={() => setMobileOpen(false)}
                                style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: 'none', background: 'rgba(255,255,255,0.07)', color: '#94a3b8', cursor: 'pointer' }}
                            >
                                <X size={17} />
                            </button>
                        </div>

                        {/* Drawer nav */}
                        <nav style={{ flex: 1, overflowY: 'auto', padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {NAV.map((item) => {
                                const active = isActive(item.href);
                                return (
                                    <Link
                                        key={item.href}
                                        to={item.href}
                                        onClick={() => setMobileOpen(false)}
                                        style={{
                                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                            padding: '11px 14px', borderRadius: 10, textDecoration: 'none',
                                            background: active ? SB_ACTIVE : 'transparent',
                                            borderLeft: active ? `3px solid ${ACCENT}` : '3px solid transparent',
                                            color: active ? TEXT_ACTIVE : TEXT_MUTED,
                                            transition: 'background 0.15s',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                                            <item.Icon size={18} />
                                            <span style={{ fontSize: 14, fontWeight: active ? 600 : 500 }}>{item.name}</span>
                                        </div>
                                        {item.badge && (
                                            <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 700, background: '#f97316', color: '#fff', borderRadius: 999 }}>
                                                {item.badge}
                                            </span>
                                        )}
                                    </Link>
                                );
                            })}
                        </nav>

                        {/* Drawer user row */}
                        <div style={{ padding: '12px', borderTop: `1px solid ${SB_BORDER}` }}>
                            <div style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '10px 12px', borderRadius: 10,
                                background: 'rgba(255,255,255,0.05)',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div style={{ width: 34, height: 34, borderRadius: '50%', background: AVATAR_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 14 }}>
                                        {user?.username?.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <p style={{ color: '#e2e8f0', fontWeight: 600, fontSize: 13, margin: 0 }}>{user?.full_name || user?.username}</p>
                                        <p style={{ color: '#64748b', fontSize: 11, margin: 0, textTransform: 'capitalize' }}>{user?.role}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={onLogout}
                                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 11px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.08)', color: '#f87171', fontSize: 12, fontWeight: 500, cursor: 'pointer' }}
                                >
                                    <LogOut size={13} /> Logout
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default StaffLayout;
