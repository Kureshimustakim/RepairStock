import { useLayoutEffect, useRef, useState } from 'react';
import { BrandMark } from '@/shared/components';
import PhoneParts from '@/features/auth/PhoneParts';
import { closeUp, openUp } from '@/features/auth/phoneMove';
import { loadBrand } from '@/shared/lib/brand';
import { setBars } from '@/shared/lib/theme';

/** The login's page: the shop, a phone in its parts, the form, and a line at the bottom.
 * One under the other on a phone, the form beside the drawing on a computer (index.css,
 * .login). `leaving`: signed in, the phone closes up and becomes the app. */
export default function AuthLayout({ leaving, onGone, foot, children }) {
    const page = useRef(null);
    const [brand] = useState(loadBrand);

    useLayoutEffect(() => (leaving ? closeUp(page.current, onGone) : openUp(page.current)), [leaving]);
    useLayoutEffect(() => () => setBars('page'), []);

    return (
        <div ref={page} className="login">
            <div className="login-page" inert={leaving ? '' : undefined}>
                <header className="login-shop flex items-center gap-[11px] lg:gap-4 px-6 pt-[calc(1.625rem+env(safe-area-inset-top))] lg:pt-14 lg:pl-[4.5rem]">
                    {brand.logo
                        ? <img src={brand.logo} alt="" className="w-[41px] h-[41px] lg:w-14 lg:h-14 rounded-full object-cover bg-white flex-shrink-0" />
                        : <BrandMark className="w-[41px] h-[41px] lg:w-14 lg:h-14" />}
                    <div className="min-w-0">
                        <h1 className="text-[25px] leading-[1.1] lg:text-4xl lg:leading-[1.1] font-bold tracking-[-0.03em] line-clamp-2">{brand.name || 'RepairStock'}</h1>
                        <p className="text-[13.5px] lg:text-base text-muted-foreground">{brand.name ? 'RepairStock' : 'Repairs, stock and money in one place'}</p>
                    </div>
                </header>
                <PhoneParts />
                <main className="login-form kb-follow px-5 pt-[18px] pb-3">{children}</main>
                <footer className="login-foot kb-follow flex items-center justify-between gap-3 px-6 lg:px-[4.5rem] min-h-[42px] lg:min-h-[66px] pb-[env(safe-area-inset-bottom)] text-[12.5px] lg:text-sm text-muted-foreground">{foot}</footer>
            </div>
        </div>
    );
}
