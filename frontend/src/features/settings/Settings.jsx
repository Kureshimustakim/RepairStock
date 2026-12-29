import { useState } from 'react';
import { Download, KeyRound, LogOut, MessageCircle, SunMoon, Tags, Upload, Wallet } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, IconCircle, PageHeader } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { useTheme } from '@/shared/lib/theme';
import { backupText, useBackup, useBackupStatus } from '@/shared/api/queries';
import { AppearanceSetting } from '@/features/settings/AppearanceSetting';
import { CategoriesSetting } from '@/features/settings/CategoriesSetting';
import { ImportRow } from '@/features/settings/ImportRow';
import { OpeningCard } from '@/features/settings/OpeningCard';
import { PasswordCard } from '@/features/settings/PasswordCard';
import { Section } from '@/features/settings/Section';
import { ShopProfileCard } from '@/features/settings/ShopProfileCard';
import { WhatsAppSetting } from '@/features/settings/WhatsAppSetting';

const LOOK = { light: 'Light', dark: 'Dark', system: 'Auto' };

export default function Settings({ onLogout }) {
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    const { choice } = useTheme();
    const desktop = useIsDesktop();
    const [pick, setPick] = useState('whatsapp');
    const sections = [
        { key: 'look', icon: SunMoon, title: 'Appearance', subtitle: `Light or dark. Now: ${LOOK[choice]}`, body: <AppearanceSetting /> },
        { key: 'whatsapp', icon: MessageCircle, title: 'WhatsApp', subtitle: 'Normal WhatsApp or WhatsApp Business', body: <WhatsAppSetting /> },
        { key: 'categories', icon: Tags, title: 'Categories', subtitle: 'Display, Battery, Middle...', body: <CategoriesSetting /> },
        {
            key: 'import', icon: Upload, title: 'Import from CSV', subtitle: 'Retailers, suppliers and stock', body: <>
                <p className="text-xs text-muted-foreground mb-1">Download the sample, fill it in Excel or Google Sheets, save as CSV and import. Every row is checked first; if any row is wrong, nothing is saved.</p>
                <ImportRow kind="retailers" label="Retailers" />
                <ImportRow kind="suppliers" label="Suppliers" />
                <ImportRow kind="stock" label="Stock" />
            </>,
        },
        { key: 'opening', icon: Wallet, title: 'Opening setup', subtitle: 'Cash and GPay in hand when you started', body: <OpeningCard /> },
        {
            key: 'backup', icon: Download, title: 'Export my data (backup)', subtitle: backupText(backup) || 'All records as CSV files and a full backup', body: <>
                <p className="text-xs text-muted-foreground mb-3">
                    One zip file: ledgers, stock, expenses, the Cash and GPay flow and more as CSV files (open in Excel), plus a full
                    backup to restore everything if the data is ever lost. Keep it safe, e.g. in Google Drive or WhatsApp it to yourself.
                    Do this at least once a week.
                </p>
                <Button className="w-full lg:w-auto lg:px-8" variant="outline" onClick={makeBackup}><Download aria-hidden="true" /> Export my data</Button>
            </>,
        },
        { key: 'password', icon: KeyRound, title: 'Change password', body: <PasswordCard /> },
    ];

    if (desktop) {
        // Computer: shop card and the section menu on the left, the chosen section on the right
        const current = sections.find((x) => x.key === pick) || sections[0];
        return (
            <div className="space-y-4">
                <PageHeader title="Settings" />
                <div className="grid grid-cols-[minmax(0,380px)_minmax(0,1fr)] gap-6 items-start">
                    <div className="space-y-4 sticky top-0">
                        <ShopProfileCard />
                        <nav aria-label="Settings" className="item-in rounded-2xl bg-card border border-border p-1.5">
                            {sections.map(({ key, icon, title, subtitle }) => (
                                <button key={key} onClick={() => setPick(key)} aria-current={pick === key ? 'true' : undefined}
                                    className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors', pick === key ? 'bg-brand-soft' : 'hover:bg-muted')}>
                                    <IconCircle icon={icon} className={cn('transition-colors', pick === key && 'bg-primary text-primary-foreground')} />
                                    <span className="min-w-0">
                                        <span className="block font-medium text-sm">{title}</span>
                                        {subtitle && <span className="block text-xs text-muted-foreground truncate">{subtitle}</span>}
                                    </span>
                                </button>
                            ))}
                            <button type="button" onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors hover:bg-destructive-soft text-destructive">
                                <IconCircle icon={LogOut} className="bg-destructive-soft text-destructive" />
                                <span className="font-medium text-sm">Logout</span>
                            </button>
                        </nav>
                    </div>
                    <Card key={current.key} className="fade-in lg:p-6">
                        <div className="flex items-center gap-3 mb-5">
                            <IconCircle icon={current.icon} size={20} className="w-11 h-11" />
                            <div>
                                <h2 className="text-lg font-semibold leading-snug">{current.title}</h2>
                                {current.subtitle && <p className="text-sm text-muted-foreground">{current.subtitle}</p>}
                            </div>
                        </div>
                        <div className="max-w-xl">{current.body}</div>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto space-y-3">
            <PageHeader title="Settings" />
            <ShopProfileCard />
            <div className="item-in rounded-2xl bg-card border border-border overflow-hidden">
                {sections.map(({ key, icon, title, subtitle, body }) => (
                    <Section key={key} icon={icon} title={title} subtitle={subtitle}>{body}</Section>
                ))}
                <button type="button" onClick={onLogout} className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-destructive-soft active:bg-destructive-soft text-destructive">
                    <IconCircle icon={LogOut} className="bg-destructive-soft text-destructive" />
                    <span className="text-[15px] font-medium">Logout</span>
                </button>
            </div>
        </div>
    );
}
