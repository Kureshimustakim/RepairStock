import { NavLink } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useHomeSummary } from '@/features/home/api';
import { rupee } from '@/shared/lib/format';
import { backupText, useBackup, useBackupStatus } from '@/shared/api/queries';
import { APP_VERSION } from '@/shared/config';
import { downloadUpdate, installDownloaded, useAppUpdate, useUpdateProgress } from '@/shared/native/appUpdate';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

/**
 * Phone page menu (⋮): a floating white card at the top right (Samsung Health style).
 * The pages in three groups with a live number beside each (from the same small
 * Home request), then Settings, Back up, Logout (asks first) and the app version / update.
 * `pages` is the app's page list (name, href, Icon); Home is in the bottom bar.
 * Tap outside, Android back or Esc closes it.
 */
const GROUPS = [
    ['Repairs', 'Bills', 'Stock', 'Prices'],
    ['Retailers', 'Suppliers'],
    ['Money', 'Reports'],
];
const LABEL = { Money: 'Cash and GPay' };

function Divider() {
    return <div aria-hidden="true" className="mx-5 my-1.5 border-t border-dotted border-[#D4D5DA]" />;
}

export default function PhoneMenu({ open, onOpenChange, pages, isActive, pathname, onLogout }) {
    const { data: home } = useHomeSummary({ enabled: open });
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
            case 'Stock': return home.low_stock.count ? [`${home.low_stock.count} low`, 'text-warning'] : null;
            case 'Retailers': return [`${rupee(home.to_collect.total)} to get`, ''];
            case 'Suppliers': return home.to_pay != null ? [`${rupee(home.to_pay)} to pay`, ''] : null;
            case 'Money': return [rupee(home.money.cash + home.money.gpay), ''];
            default: return null;
        }
    };

    const rowClass = 'pressable w-full flex items-center gap-3 min-h-11 px-5 text-left text-[15px] focus:outline-none focus-visible:bg-muted';
    const row = ({ name, href }) => {
        const on = isActive(pathname, href);
        const h = hint(name);
        return (
            <NavLink key={href} to={href} replace end={href === '/'}
                className={cn(rowClass, 'text-foreground', on ? 'font-semibold bg-[#E6E7EB]' : 'hover:bg-muted active:bg-muted')}>
                <span className="flex-1 truncate">{LABEL[name] || name}</span>
                {h && <span className={cn('text-xs tabular-nums', h[1] || 'text-muted-foreground')}>{h[0]}</span>}
            </NavLink>
        );
    };

    const logout = async () => {
        onOpenChange(false);
        if (await askConfirm({ title: 'Log out?', message: 'You will need your username and password to log in again.', confirmText: 'Log out' })) onLogout();
    };
    // The version line's update link: Update / Downloading % / Install / Try again
    const updateAction = () => {
        const step = progress.build === latest.build ? progress.step : 'idle';
        const link = 'font-semibold text-primary';
        if (step === 'downloading') return <span className="tabular-nums text-foreground">Downloading {progress.percent}%</span>;
        if (step === 'install' || step === 'allow') return <button type="button" onClick={installDownloaded} className={link}>Install {latest.version}</button>;
        return <button type="button" onClick={() => downloadUpdate(latest)} className={link}>{step === 'error' ? 'Try again' : `Update to ${latest.version}`}</button>;
    };
    const settings = page('Settings');
    const backupLate = backup && (backup.days === null || backup.days === undefined || backup.days >= 7);

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/10 fade-in" />
                <DialogPrimitive.Content aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); e.currentTarget.focus(); }}
                    className="menu-pop fixed z-50 right-3 top-[calc(0.75rem+env(safe-area-inset-top))] w-[264px] max-w-[calc(100vw-1.5rem)]
                        max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto
                        rounded-[28px] bg-card shadow-premium-xl py-2.5 focus:outline-none">
                    <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
                    <nav aria-label="Pages">
                        {GROUPS.map((names, i) => (
                            <div key={names[0]}>
                                {i > 0 && <Divider />}
                                {names.map((n) => page(n)).filter(Boolean).map(row)}
                            </div>
                        ))}
                    </nav>
                    <Divider />
                    {settings && row(settings)}
                    <button type="button" onClick={makeBackup} className={cn(rowClass, 'hover:bg-muted active:bg-muted')}>
                        <span className="flex-1 min-w-0 leading-tight">Back up
                            <span className={cn('block text-xs', backupLate ? 'text-warning' : 'text-muted-foreground')}>{backupText(backup)}</span>
                        </span>
                    </button>
                    <button type="button" onClick={logout} className={cn(rowClass, 'text-destructive hover:bg-destructive-soft active:bg-destructive-soft')}>
                        Logout
                    </button>
                    <div className="flex items-center justify-between gap-2 px-5 pt-2 pb-1 text-[11.5px] text-muted-foreground">
                        <span>RepairStock {APP_VERSION === 'dev' ? '' : APP_VERSION}</span>
                        {latest ? updateAction() : checked ? <span className="text-success">Up to date</span> : null}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
