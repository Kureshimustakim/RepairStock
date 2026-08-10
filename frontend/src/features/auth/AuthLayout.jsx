export default function AuthLayout({ children, portalType = 'staff' }) {
    const isRetailer = portalType === 'retailer';

    const features = isRetailer
        ? ['Wholesale pricing & bulk ordering', 'Real-time order tracking', 'Khata / ledger management', 'RMA & return requests']
        : ['Repair job tracking & Kanban board', 'Inventory & stock management', 'Sales, purchases & payments', 'Reports & business analytics'];

    return (
        <div className="min-h-screen flex bg-background relative overflow-hidden">

            {/* ── Left side — Half moon / curved dark shape ── */}
            <div
                className="hidden lg:flex fixed top-0 left-0 bottom-0 w-[48%] flex-col justify-between z-10"
                style={{
                    background: '#0a0f1a',
                    borderRadius: '0 50% 50% 0',
                    boxShadow: '20px 0 60px rgba(0,0,0,0.3)',
                }}
            >
                {/* Subtle inner glow */}
                <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: '0 50% 50% 0' }}>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full"
                        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.03) 0%, transparent 70%)' }}
                    />
                </div>

                {/* Content */}
                <div className="relative z-10 flex flex-col h-full justify-between p-12 pr-24">
                    {/* Logo + Brand — BIG and prominent */}
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center shadow-xl">
                            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
                                <polygon points="16,4 28,27 4,27" fill="black" />
                            </svg>
                        </div>
                        <div className="flex flex-col leading-tight">
                            <span className="text-white font-bold text-2xl tracking-tight">RepairStock</span>
                            <span className="text-white/50 text-sm font-medium">Real Mobile Care</span>
                        </div>
                    </div>

                    {/* Center content */}
                    <div className="space-y-8">
                        <div className="space-y-4">
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/10">
                                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                                <span className="text-white/80 text-xs font-semibold uppercase tracking-wider">
                                    {isRetailer ? 'Retailer Portal' : 'Staff Portal'}
                                </span>
                            </div>
                            <h1 className="text-white text-5xl font-bold leading-tight tracking-tight">
                                Your business,<br />simplified<br />with us.
                            </h1>
                            <p className="text-white/50 text-base leading-relaxed max-w-[280px]">
                                {isRetailer
                                    ? 'Browse catalog, place orders, and track your ledger.'
                                    : 'Repairs, inventory, sales, customers and reports — all in one place.'}
                            </p>
                        </div>

                        {/* Feature list */}
                        <div className="space-y-3">
                            {features.map((item) => (
                                <div key={item} className="flex items-center gap-3">
                                    <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                                        <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth="3">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                        </svg>
                                    </div>
                                    <span className="text-white/70 text-sm">{item}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Footer */}
                    <p className="text-white/30 text-xs">
                        © {new Date().getFullYear()} Real Mobile Care
                    </p>
                </div>
            </div>

            {/* ── Right Panel — Form ── */}
            <div className="w-full lg:ml-[48%] flex items-center justify-center px-6 py-12 lg:px-16 min-h-screen">
                <div className="w-full max-w-md">
                    {/* Mobile logo */}
                    <div className="lg:hidden flex items-center gap-3 mb-10">
                        <div className="w-9 h-9 rounded-full bg-gray-900 flex items-center justify-center">
                            <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
                                <polygon points="16,4 28,27 4,27" fill="white" />
                            </svg>
                        </div>
                        <div className="flex flex-col leading-tight">
                            <span className="font-bold text-foreground text-lg">RepairStock</span>
                            <span className="text-muted-foreground text-[10px] font-medium">Real Mobile Care</span>
                        </div>
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
