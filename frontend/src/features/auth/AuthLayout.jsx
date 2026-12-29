import { BrandMark } from '@/shared/components';
import { loadBrand } from '@/shared/lib/brand';

/** Midnight header with the shop's logo and name, then the page content in a card. */
export default function AuthLayout({ children, footer }) {
    const brand = loadBrand();
    return (
        <div className="min-h-dvh bg-background flex flex-col">
            <header className="surface-hero rounded-b-[2.5rem] px-6 pt-[calc(3rem+env(safe-area-inset-top))] pb-20 text-center">
                {brand.logo
                    ? <img src={brand.logo} alt="" className="pop-in w-20 h-20 rounded-full object-cover mx-auto bg-white" />
                    : <BrandMark className="pop-in w-20 h-20 mx-auto bg-primary-soft" />}
                <h1 className="mt-4 text-2xl font-bold tracking-[-0.02em]">{brand.name || 'RepairStock'}</h1>
                <p className="text-sm text-muted-foreground mt-0.5">{brand.name ? 'RepairStock' : 'Repairs, stock and money in one place'}</p>
            </header>
            <main className="flex-1 px-5 -mt-12 pb-8">
                <div className="fade-in w-full max-w-md mx-auto bg-popover rounded-3xl shadow-float p-6">{children}</div>
                {footer && <div className="max-w-md mx-auto mt-6 text-center text-xs text-muted-foreground">{footer}</div>}
            </main>
        </div>
    );
}
