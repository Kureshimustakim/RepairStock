import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, LogOut, Settings, X } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet';
import { BrandMark } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort } from '@/shared/lib/format';
import { backupText, useBackup, useBackupStatus } from '@/shared/api/queries';
import { APP_VERSION, downloadUpdate, installDownloaded, useAppUpdate, useUpdateProgress } from '@/shared/lib/appUpdate';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

/**
 * Phone page menu (☰), a rounded panel floating off the right edge: the shop
 * at the top (opens its profile), the pages with icons in soft circles and a
 * live number tag (from the same small Home request), then round Settings,
 * Back up and Logout (asks first) buttons and the app version / update.
 * `pages` is the app's page list (name, href, Icon); Home is in the bottom bar.
 */
const ORDER = ['Repairs', 'Bills', 'Stock', 'Prices', 'Retailers', 'Suppliers', 'Money', 'Reports'];
const LABEL = { Money: 'Cash and GPay' };

// The short backup age for the Back up button
const backupAge = (b) => {
    if (!b) return '';
    if (b.days === null || b.days === undefined) return 'never';
    if (b.days === 0) return 'today';
    return b.days === 1 ? '1 day ago' : `${b.days} days ago`;
};

export default function PhoneMenu({ open, onOpenChange, pages, isActive, pathname, shop, onLogout }) {
    const navigate = useNavigate();
    const { data: home } = useQuery({ queryKey: ['home'], queryFn: () => get('/reports/home'), enabled: open });
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    const { latest, checked } = useAppUpdate();
    const progress = useUpdateProgress();
    const page = (name) => pages.find((p) => p.name === name);

    // The tag shown beside a page: [text, tag colour classes]
    const hint = (name) => {
        if (!home) return null;
        const open = home.repairs.received + home.repairs.in_repair + home.repairs.ready;
        switch (name) {
            case 'Repairs': return open ? [`${open} open`, ''] : null;
            case 'Stock': return home.low_stock.count ? [`${home.low_stock.count} low`, 'bg-amber-100 text-amber-800'] : null;
            case 'Retailers': return [rupeeShort(home.to_collect.total), home.to_collect.total > 0 ? 'bg-red-100 text-red-700' : ''];
            case 'Suppliers': return home.to_pay != null ? [rupeeShort(home.to_pay), home.to_pay > 0 ? 'bg-red-100 text-red-700' : ''] : null;
            case 'Money': return [rupee(home.money.cash + home.money.gpay), ''];
            default: return null;
        }
    };

    const row = ({ name, href, Icon }) => {
        const on = isActive(pathname, href);
        const h = hint(name);
        return (
            <NavLink key={href} to={href} replace end={href === '/'}
                className={cn('pressable flex items-center gap-3 h-[46px] px-1.5 rounded-2xl text-sm font-medium',
                    on ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted/60')}>
                <span className={cn('w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0', on ? 'bg-white text-foreground' : 'bg-muted text-foreground')}>
                    <Icon size={17} strokeWidth={1.9} />
                </span>
                <span className="flex-1 truncate">{LABEL[name] || name}</span>
                {h && <span className={cn('text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full mr-1',
                    on ? 'bg-white/15 text-white' : h[1] || 'bg-muted text-foreground/75')}>{h[0]}</span>}
            </NavLink>
        );
    };

    const logout = async () => {
        if (await askConfirm({ title: 'Log out?', message: 'You will need your username and password to log in again.', confirmText: 'Log out' })) onLogout();
    };
    // The version line's update link: Update / Downloading % / Install / Try again
    const updateAction = () => {
        const step = progress.build === latest.build ? progress.step : 'idle';
        const link = 'font-semibold text-foreground underline underline-offset-2';
        if (step === 'downloading') return <span className="tabular-nums text-foreground">Downloading {progress.percent}%</span>;
        if (step === 'install' || step === 'allow') return <button type="button" onClick={installDownloaded} className={link}>Install {latest.version}</button>;
        return <button type="button" onClick={() => downloadUpdate(latest)} className={link}>{step === 'error' ? 'Try again' : `Update to ${latest.version}`}</button>;
    };
    const settings = page('Settings');
    const settingsOn = settings && isActive(pathname, settings.href);
    const late = backup && (backup.days === null || backup.days === undefined || backup.days >= 7);

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" aria-describedby={undefined}
                className={cn('w-[290px] max-w-[calc(100vw-24px)] h-auto p-0 bg-white flex flex-col gap-0 border-0 rounded-[30px] shadow-2xl',
                    'top-[calc(12px+env(safe-area-inset-top))] bottom-[calc(12px+env(safe-area-inset-bottom))] right-3',
                    'data-[state=open]:slide-in-from-right-[110%] data-[state=closed]:slide-out-to-right-[110%] [&>button.absolute]:hidden')}>
                {/* The shop: tap to open its profile in Settings */}
                <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
                    <button type="button" onClick={() => navigate('/settings', { replace: true })} className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
                        <BrandMark className="w-[38px] h-[38px]" />
                        <span className="min-w-0">
                            <SheetTitle className="text-[15px] font-semibold truncate leading-tight">{shop?.shop_name || 'RepairStock'}</SheetTitle>
                            <span className="block text-xs text-muted-foreground truncate">
                                {[shop?.owner_name, shop?.phone].filter(Boolean).join(' · ') || 'Shop profile'}
                            </span>
                        </span>
                    </button>
                    <button type="button" aria-label="Close" onClick={() => onOpenChange(false)}
                        className="pressable w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground shrink-0"><X size={16} /></button>
                </div>

                <nav aria-label="Pages" className="flex-1 overflow-y-auto px-3 pb-2">
                    {ORDER.map((n) => page(n)).filter(Boolean).map(row)}
                </nav>

                <div className="mx-3 border-t border-border pt-3 pb-3.5">
                    <div className="flex items-center gap-2 px-1">
                        {settings && (
                            <NavLink to={settings.href} replace aria-label="Settings"
                                className={cn('pressable w-11 h-11 rounded-full flex items-center justify-center shrink-0',
                                    settingsOn ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                                <Settings size={19} strokeWidth={1.9} />
                            </NavLink>
                        )}
                        <button type="button" onClick={makeBackup} title={backupText(backup)}
                            className="pressable flex-1 min-w-0 h-11 rounded-full bg-primary text-primary-foreground text-[13px] font-semibold flex items-center justify-center gap-1.5">
                            <Download size={15} strokeWidth={2} />
                            <span className="truncate">Back up{backup ? ' · ' : ''}<span className={late ? 'text-amber-300' : 'text-white/70'}>{backupAge(backup)}</span></span>
                        </button>
                        <button type="button" onClick={logout} aria-label="Logout"
                            className="pressable w-11 h-11 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                            <LogOut size={19} strokeWidth={1.9} />
                        </button>
                    </div>
                    <div className="text-center pt-2.5 text-[11px] text-muted-foreground">
                        RepairStock {APP_VERSION === 'dev' ? '' : APP_VERSION}
                        {latest ? <> · {updateAction()}</> : checked ? <> · <span className="text-green-700">Up to date</span></> : null}
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
