import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, LogOut, X } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet';
import { BrandMark } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort } from '@/shared/lib/format';
import { backupText, useBackup, useBackupStatus } from '@/shared/api/queries';
import { APP_VERSION } from '@/shared/config';
import { downloadUpdate, installDownloaded, useAppUpdate, useUpdateProgress } from '@/shared/native/appUpdate';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

/**
 * Phone page menu (☰): the shop at the top, the pages in three groups with a
 * live number beside each (from the same small Home request), then Settings,
 * backup, Logout (asks first) and the app version / update.
 * `pages` is the app's page list (name, href, Icon); Home is in the bottom bar.
 */
const GROUPS = [
    ['Work', ['Repairs', 'Bills', 'Stock', 'Prices']],
    ['People', ['Retailers', 'Suppliers']],
    ['Money', ['Money', 'Reports']],
];
const LABEL = { Money: 'Cash and GPay' };

export default function PhoneMenu({ open, onOpenChange, pages, isActive, pathname, shop, onLogout }) {
    const navigate = useNavigate();
    const { data: home } = useQuery({ queryKey: ['home'], queryFn: () => get('/reports/home'), enabled: open });
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    const { latest, checked } = useAppUpdate();
    const progress = useUpdateProgress();
    const page = (name) => pages.find((p) => p.name === name);

    // The number shown beside a page: [text, colour class]
    const hint = (name) => {
        if (!home) return null;
        const open = home.repairs.received + home.repairs.in_repair + home.repairs.ready;
        switch (name) {
            case 'Repairs': return open ? [`${open} open`, ''] : null;
            case 'Stock': return home.low_stock.count ? [`${home.low_stock.count} low`, 'text-amber-700'] : null;
            case 'Retailers': return [`${rupeeShort(home.to_collect.total)} to get`, home.to_collect.total > 0 ? 'text-red-700' : ''];
            case 'Suppliers': return home.to_pay != null ? [`${rupeeShort(home.to_pay)} to pay`, ''] : null;
            case 'Money': return [rupee(home.money.cash + home.money.gpay), ''];
            default: return null;
        }
    };

    const row = ({ name, href, Icon }) => {
        const on = isActive(pathname, href);
        const h = hint(name);
        return (
            <NavLink key={href} to={href} replace end={href === '/'}
                className={cn('pressable flex items-center gap-3 h-10 px-3 rounded-full text-sm font-medium',
                    on ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted')}>
                <Icon size={18} strokeWidth={1.9} className={on ? 'text-white/85' : 'text-muted-foreground'} />
                <span className="flex-1 truncate">{LABEL[name] || name}</span>
                {h && <span className={cn('text-xs tabular-nums', on ? 'text-white/80' : h[1] || 'text-muted-foreground')}>{h[0]}</span>}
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
    const neverBacked = backup && (backup.days === null || backup.days === undefined);

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" aria-describedby={undefined}
                className="w-[300px] max-w-[85vw] p-0 bg-white flex flex-col gap-0 [&>button.absolute]:hidden">
                {/* The shop: tap to open its profile in Settings */}
                <div className="flex items-center gap-2.5 pl-4 pr-3 pt-[calc(1rem+env(safe-area-inset-top))] pb-3.5 border-b border-border">
                    <button type="button" onClick={() => navigate('/settings', { replace: true })} className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
                        <BrandMark className="w-[38px] h-[38px]" />
                        <span className="min-w-0">
                            <SheetTitle className="text-[15px] font-semibold truncate leading-tight">{shop?.shop_name || 'RepairStock'}</SheetTitle>
                            <span className="block text-xs text-muted-foreground truncate">
                                {[shop?.owner_name, shop?.phone].filter(Boolean).join(' · ') || 'Shop profile'}
                            </span>
                        </span>
                    </button>
                    <button type="button" aria-label="Close" onClick={() => onOpenChange(false)} className="p-1.5 text-muted-foreground"><X size={18} /></button>
                </div>

                <nav aria-label="Pages" className="flex-1 overflow-y-auto px-2.5 py-1.5">
                    {GROUPS.map(([group, names]) => (
                        <div key={group}>
                            <p className="text-[10.5px] tracking-wider font-semibold text-muted-foreground/80 px-2 pt-3 pb-1 uppercase">{group}</p>
                            {names.map((n) => page(n)).filter(Boolean).map(row)}
                        </div>
                    ))}
                </nav>

                <div className="border-t border-border px-2.5 pt-2 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
                    {settings && row(settings)}
                    <div className="flex items-center gap-3 h-11 pl-3 pr-1">
                        <Download size={18} strokeWidth={1.9} className="text-muted-foreground" />
                        <span className="flex-1 min-w-0 text-sm font-medium leading-tight">Backup
                            <span className={cn('block text-[11.5px] font-normal', neverBacked || backup?.days >= 7 ? 'text-amber-700' : 'text-muted-foreground')}>{backupText(backup)}</span>
                        </span>
                        <button type="button" onClick={makeBackup} className="pressable h-8 px-3 rounded-full bg-primary text-primary-foreground text-xs font-semibold">Back up</button>
                    </div>
                    <button type="button" onClick={logout} className="pressable w-full flex items-center gap-3 h-10 px-3 rounded-full text-sm font-medium text-red-700 hover:bg-red-50">
                        <LogOut size={18} strokeWidth={1.9} /> Logout
                    </button>
                    <div className="flex items-center justify-between px-3 pt-1.5 text-[11.5px] text-muted-foreground">
                        <span>RepairStock {APP_VERSION === 'dev' ? '' : APP_VERSION}</span>
                        {latest ? updateAction() : checked ? <span className="text-green-700">Up to date</span> : null}
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
