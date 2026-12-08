import { Download, KeyRound, LogOut, MessageCircle, Tags, Upload, Wallet } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/components';
import { backupText, useBackup, useBackupStatus } from '@/shared/api/queries';
import { CategoriesSetting } from '@/features/settings/CategoriesSetting';
import { ImportRow } from '@/features/settings/ImportRow';
import { OpeningCard } from '@/features/settings/OpeningCard';
import { PasswordCard } from '@/features/settings/PasswordCard';
import { Section } from '@/features/settings/Section';
import { ShopProfileCard } from '@/features/settings/ShopProfileCard';
import { WhatsAppSetting } from '@/features/settings/WhatsAppSetting';

export default function Settings({ onLogout }) {
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    return (
        <div className="max-w-3xl space-y-4">
            <PageHeader title="Settings" />
            <ShopProfileCard />
            <div className="rounded-3xl bg-card border border-border shadow-sm overflow-hidden">
                <Section icon={MessageCircle} title="WhatsApp" subtitle="Normal WhatsApp or WhatsApp Business">
                    <WhatsAppSetting />
                </Section>
                <Section icon={Tags} title="Categories" subtitle="Display, Battery, Middle...">
                    <CategoriesSetting />
                </Section>
                <Section icon={Upload} title="Import from CSV" subtitle="Retailers, suppliers and stock">
                    <p className="text-xs text-muted-foreground mb-1">Download the sample, fill it in Excel or Google Sheets, save as CSV and import. Every row is checked first; if any row is wrong, nothing is saved.</p>
                    <ImportRow kind="retailers" label="Retailers" />
                    <ImportRow kind="suppliers" label="Suppliers" />
                    <ImportRow kind="stock" label="Stock" />
                </Section>
                <Section icon={Wallet} title="Opening setup" subtitle="Cash and GPay in hand when you started">
                    <OpeningCard />
                </Section>
                <Section icon={Download} title="Export my data (backup)" subtitle={backupText(backup) || 'All records as CSV files and a full backup'}>
                    <p className="text-xs text-muted-foreground mb-3">
                        One zip file: ledgers, stock, expenses, the Cash and GPay flow and more as CSV files (open in Excel), plus a full
                        backup to restore everything if the data is ever lost. Keep it safe, e.g. in Google Drive or WhatsApp it to yourself.
                        Do this at least once a week.
                    </p>
                    <Button className="w-full" variant="outline" onClick={makeBackup}><Download className="w-4 h-4 mr-1" /> Export my data</Button>
                </Section>
                <Section icon={KeyRound} title="Change password">
                    <PasswordCard />
                </Section>
                <button type="button" onClick={onLogout} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/50 text-destructive">
                    <span className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0"><LogOut size={18} /></span>
                    <span className="font-semibold">Logout</span>
                </button>
            </div>
        </div>
    );
}
