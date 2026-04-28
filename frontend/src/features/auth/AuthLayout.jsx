import { Smartphone } from 'lucide-react';

export default function AuthLayout({ children, portalType = 'staff' }) {
    const isRetailer = portalType === 'retailer';

    const bg = isRetailer
        ? 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)'
        : 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0f172a 100%)';

    const accentColor = isRetailer ? '#818cf8' : '#38bdf8';
    const accentBg    = isRetailer ? 'rgba(129,140,248,0.25)' : 'rgba(56,189,248,0.2)';
    const accentText  = isRetailer ? '#c7d2fe' : '#bae6fd';

    const features = isRetailer
        ? ['Wholesale pricing & bulk ordering', 'Real-time order tracking', 'Khata / ledger management', 'RMA & return requests']
        : ['Repair job tracking & Kanban board', 'Inventory & stock management', 'Sales, purchases & payments', 'Reports & business analytics'];

    const stats = isRetailer
        ? [{ value: 'B2B', label: 'Wholesale' }, { value: 'Live', label: 'Order Tracking' }, { value: 'Secure', label: 'Transactions' }]
        : [{ value: '100%', label: 'Stock Visibility' }, { value: 'Live', label: 'Repair Updates' }, { value: 'PDF', label: 'Reports' }];

    return (
        <div className="min-h-screen flex">

            {/* ── Left Panel ── */}
            <div
                className="hidden lg:flex lg:w-1/2 flex-col justify-between overflow-hidden relative"
                style={{ background: bg, padding: '3.5rem' }}
            >
                {/* Decorative circle — top right, pushed far enough not to overlap text */}
                <div style={{
                    position: 'absolute', width: 360, height: 360,
                    top: -120, right: -120,
                    borderRadius: '50%',
                    background: accentColor,
                    opacity: 0.08,
                    pointerEvents: 'none',
                }} />
                {/* Decorative circle — bottom left */}
                <div style={{
                    position: 'absolute', width: 280, height: 280,
                    bottom: -90, left: -90,
                    borderRadius: '50%',
                    background: accentColor,
                    opacity: 0.08,
                    pointerEvents: 'none',
                }} />
                {/* Subtle grid */}
                <div style={{
                    position: 'absolute', inset: 0,
                    backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.05) 1px,transparent 1px)',
                    backgroundSize: '44px 44px',
                    pointerEvents: 'none',
                }} />

                {/* All content above decorations */}
                <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>

                    {/* Logo */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                            width: 44, height: 44, borderRadius: 12,
                            background: accentColor,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <Smartphone size={22} color="#ffffff" />
                        </div>
                        <span style={{ color: '#ffffff', fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em' }}>
                            RepairStock
                        </span>
                    </div>

                    {/* Center content */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

                        {/* Badge */}
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                            padding: '0.4rem 1rem', borderRadius: 999,
                            background: accentBg,
                            border: `1px solid ${accentColor}60`,
                            width: 'fit-content',
                        }}>
                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: accentColor, display: 'inline-block' }} />
                            <span style={{ color: accentText, fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                                {isRetailer ? 'Retailer Portal' : 'Staff Portal'}
                            </span>
                        </div>

                        {/* Heading + description */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <h1 style={{ color: '#ffffff', fontWeight: 800, fontSize: '3rem', lineHeight: 1.15, letterSpacing: '-0.02em', margin: 0 }}>
                                {isRetailer ? <>Your wholesale<br />business, simplified.</> : <>Manage your shop<br />with confidence.</>}
                            </h1>
                            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: '1.1rem', lineHeight: 1.65, margin: 0 }}>
                                {isRetailer
                                    ? 'Browse wholesale catalog, place bulk orders, and track your ledger — all in one place.'
                                    : 'Repairs, inventory, sales, customers and reports — everything your shop needs.'}
                            </p>
                        </div>

                        {/* Feature list */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                            {features.map((item) => (
                                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <div style={{
                                        width: 24, height: 24, borderRadius: '50%',
                                        background: accentBg,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        flexShrink: 0,
                                    }}>
                                        <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke={accentText} strokeWidth="2.5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                        </svg>
                                    </div>
                                    <span style={{ color: '#ffffff', fontSize: '1rem' }}>{item}</span>
                                </div>
                            ))}
                        </div>

                        {/* Stat strip */}
                        <div style={{
                            display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: '1rem', paddingTop: '1.5rem',
                            borderTop: '1px solid rgba(255,255,255,0.15)',
                        }}>
                            {stats.map((stat) => (
                                <div key={stat.label} style={{ textAlign: 'center' }}>
                                    <p style={{ color: '#ffffff', fontWeight: 800, fontSize: '1.3rem', margin: 0 }}>{stat.value}</p>
                                    <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: '0.8rem', marginTop: '0.2rem' }}>{stat.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Footer */}
                    <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.82rem', margin: 0 }}>
                        © {new Date().getFullYear()} RepairStock. All rights reserved.
                    </p>
                </div>
            </div>

            {/* ── Right Panel — Form ── */}
            <div className="w-full lg:w-1/2 flex items-center justify-center bg-white" style={{ padding: '3rem 4rem' }}>
                <div style={{ width: '100%', maxWidth: 560 }}>
                    {/* Mobile logo */}
                    <div className="lg:hidden" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' }}>
                        <div style={{
                            width: 36, height: 36, borderRadius: 10,
                            background: isRetailer ? '#4f46e5' : '#0f172a',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <Smartphone size={18} color="#ffffff" />
                        </div>
                        <span style={{ fontWeight: 700, color: '#111827', fontSize: '1.1rem' }}>RepairStock</span>
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
