import { loadBrand } from '@/shared/lib/brand';

/** The RepairStock mark (same triangle as the app icon). */
function Mark({ className = '' }) {
    return (
        <div className={`rounded-full bg-background flex items-center justify-center shadow-lg ${className}`}>
            <svg width="45%" height="45%" viewBox="0 0 32 32" aria-hidden="true">
                <polygon points="16,4 28,27 4,27" fill="hsl(var(--primary))" />
            </svg>
        </div>
    );
}

/** Dark brown header with the shop's logo and name, then the page content in a card. */
export default function AuthLayout({ children, footer }) {
    const brand = loadBrand();
    return (
        <div className="min-h-dvh bg-background flex flex-col">
            <header className="hero-gradient text-primary-foreground rounded-b-[2.5rem] px-6 pt-12 pb-20 text-center">
                {brand.logo
                    ? <img src={brand.logo} alt="" className="pop-in w-20 h-20 rounded-full object-cover mx-auto bg-white shadow-lg" />
                    : <Mark className="pop-in w-20 h-20 mx-auto" />}
                <h1 className="page-enter mt-4 text-2xl font-extrabold tracking-tight">{brand.name || 'RepairStock'}</h1>
                <p className="text-sm opacity-75">{brand.name ? 'RepairStock' : 'Repairs, stock and money in one place'}</p>
            </header>
            <main className="flex-1 px-5 -mt-12 pb-8">
                <div className="page-enter w-full max-w-md mx-auto bg-card border border-border rounded-3xl shadow-lg p-6" style={{ animationDelay: '60ms' }}>{children}</div>
                {footer && <div className="max-w-md mx-auto mt-6 text-center text-xs text-muted-foreground">{footer}</div>}
            </main>
        </div>
    );
}
