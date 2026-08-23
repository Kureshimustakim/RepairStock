import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useQueryClient } from '@tanstack/react-query';
import { Sun, Moon, Monitor, Fingerprint, RefreshCw, AlertTriangle, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { axiosInstance } from '../App';
import { isRememberedSession } from '../utils/security';
import { isBiometricAvailable, isBiometricEnabled, setBiometricEnabled, verifyBiometric } from '../utils/biometric';
import { getThemePreference, setThemePreference } from '../utils/theme';
import { getConflictOperations, countPendingOperations, resetToPending, removePendingOperation } from '../utils/offlineCache';
import { triggerSync } from '../utils/syncEngine';

const THEME_OPTIONS = [
    { value: 'light', label: 'Light', Icon: Sun },
    { value: 'dark', label: 'Dark', Icon: Moon },
    { value: 'system', label: 'System', Icon: Monitor },
];

export default function Preferences() {
    const queryClient = useQueryClient();
    const [theme, setTheme] = useState(getThemePreference());
    const [biometricAvailable, setBiometricAvailable] = useState(false);
    const [biometricEnabled, setBiometricEnabledState] = useState(false);
    const [pendingCount, setPendingCount] = useState(0);
    const [conflicts, setConflicts] = useState([]);
    const [syncing, setSyncing] = useState(false);
    const isNative = Capacitor.isNativePlatform();

    useEffect(() => {
        if (isRememberedSession()) {
            isBiometricAvailable().then(setBiometricAvailable);
            setBiometricEnabledState(isBiometricEnabled());
        }
    }, []);

    const refreshSyncState = async () => {
        setPendingCount(await countPendingOperations());
        setConflicts(await getConflictOperations());
    };

    useEffect(() => {
        if (isNative) refreshSyncState();
    }, [isNative]);

    const handleSyncNow = async () => {
        setSyncing(true);
        try {
            await triggerSync(axiosInstance, queryClient);
            await refreshSyncState();
        } finally {
            setSyncing(false);
        }
    };

    const handleRetry = async (op) => {
        await resetToPending(op.op_id);
        await handleSyncNow();
    };

    const handleDiscard = async (op) => {
        await removePendingOperation(op.op_id);
        await refreshSyncState();
        toast.success('Discarded — this change will not be saved to the server');
    };

    const handleThemeChange = (value) => {
        setThemePreference(value);
        setTheme(value);
    };

    const handleToggleBiometric = async () => {
        if (biometricEnabled) {
            setBiometricEnabled(false);
            setBiometricEnabledState(false);
            toast.success('Fingerprint login disabled');
            return;
        }
        if (await verifyBiometric('Enable fingerprint login')) {
            setBiometricEnabled(true);
            setBiometricEnabledState(true);
            toast.success('Fingerprint login enabled');
        } else {
            toast.error('Fingerprint verification failed');
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Settings</h1>
                <p className="text-muted-foreground">App appearance and device sign-in preferences</p>
            </div>

            <Card className="p-5 space-y-3">
                <div>
                    <h2 className="text-sm font-semibold text-foreground">Theme</h2>
                    <p className="text-sm text-muted-foreground">Choose how RepairStock looks on this device.</p>
                </div>
                <div className="flex gap-2 max-w-sm">
                    {THEME_OPTIONS.map(({ value, label, Icon }) => (
                        <button
                            key={value}
                            onClick={() => handleThemeChange(value)}
                            className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-lg text-sm font-medium border transition-colors ${theme === value
                                ? 'bg-foreground text-background border-foreground'
                                : 'text-muted-foreground border-border hover:bg-muted'
                                }`}
                        >
                            <Icon size={18} />
                            {label}
                        </button>
                    ))}
                </div>
            </Card>

            {biometricAvailable && (
                <Card className="p-5 flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-full bg-muted text-foreground">
                            <Fingerprint size={18} />
                        </div>
                        <div>
                            <h2 className="text-sm font-semibold text-foreground">Fingerprint login</h2>
                            <p className="text-sm text-muted-foreground">
                                Unlock your remembered session with a fingerprint instead of retyping your password.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleToggleBiometric}
                        className={`shrink-0 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${biometricEnabled
                            ? 'bg-muted text-foreground hover:bg-border'
                            : 'bg-foreground text-background hover:opacity-90'
                            }`}
                    >
                        {biometricEnabled ? 'Turn off' : 'Turn on'}
                    </button>
                </Card>
            )}

            {isNative && (
                <Card className="p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-semibold text-foreground">Offline Sync</h2>
                            <p className="text-sm text-muted-foreground">
                                {pendingCount > 0
                                    ? `${pendingCount} change(s) waiting to sync to the server.`
                                    : 'Everything on this device is synced.'}
                            </p>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSyncNow}
                            disabled={syncing}
                            className="shrink-0"
                        >
                            <RefreshCw size={14} className={`mr-1.5 ${syncing ? 'animate-spin' : ''}`} />
                            Sync now
                        </Button>
                    </div>

                    {conflicts.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-border">
                            <div className="flex items-center gap-2 text-amber-600">
                                <AlertTriangle size={16} />
                                <h3 className="text-sm font-semibold">
                                    {conflicts.length} change(s) couldn't be saved
                                </h3>
                            </div>
                            <div className="space-y-2">
                                {conflicts.map((op) => (
                                    <div key={op.op_id} className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                                        <p className="text-sm font-medium text-foreground capitalize">
                                            {op.action} {op.entity}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {op.conflict_reason || 'The server rejected this change.'}
                                        </p>
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleRetry(op)}>
                                                <RefreshCw size={12} className="mr-1" /> Retry
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-7 text-xs text-red-600 hover:text-red-700"
                                                onClick={() => handleDiscard(op)}
                                            >
                                                <Trash2 size={12} className="mr-1" /> Discard
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </Card>
            )}
        </div>
    );
}
